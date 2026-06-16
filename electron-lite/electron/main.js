const { app, BrowserWindow, ipcMain, desktopCapturer } = require('electron');
const path = require('path');
const isDev = !app.isPackaged;
const { chromium, firefox, webkit } = require('playwright');

let mainWindow;
let activeBrowser = null;
let activeContext = null;
let activePage = null;

const BROWSER_ENGINES = { chromium, firefox, webkit };

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    titleBarStyle: 'hiddenInset',
    title: 'Sentinel Desktop',
    icon: path.join(__dirname, '../public/app-logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.setMenu(null);

  mainWindow.loadURL(
    isDev
      ? 'http://localhost:5173'
      : `file://${path.join(__dirname, '../dist/index.html')}`
  );

  if (isDev) {
    mainWindow.webContents.openDevTools();
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// ── Playwright Integration ──────────────────────

ipcMain.handle('start-testing', async (event, { url, browserType = 'chromium' }) => {
  const win = mainWindow; // Capture reference
  try {
    if (activeBrowser) {
      await activeBrowser.close();
    }
    
    const engine = BROWSER_ENGINES[browserType] || chromium;
    console.log(`Starting ${browserType} session for: ${url}`);

    activeBrowser = await engine.launch({ 
      headless: false,
      args: ['--start-maximized']
    });

    activeContext = await activeBrowser.newContext({
      viewport: null, // Let it use system default / maximized
    });



    // Inject motion tracking script into all pages within this context globally
    await activeContext.addInitScript(() => {
      // Capture clicks
      window.addEventListener('mousedown', (e) => {
        window.recordEvent({
          type: 'click',
          tag: e.target.tagName,
          text: e.target.innerText?.substring(0, 30),
          id: e.target.id,
          class: e.target.className,
          time: Date.now()
        });
      }, true);

      // Capture inputs
      window.addEventListener('change', (e) => {
        window.recordEvent({
          type: 'input',
          tag: e.target.tagName,
          text: `Changed: ${e.target.name || e.target.id}`,
          time: Date.now()
        });
      }, true);

      // Capture mouse movement (throttled)
      let lastMove = 0;
      window.addEventListener('mousemove', (e) => {
        const now = Date.now();
        if (now - lastMove < 500) return; 
        lastMove = now;
        window.recordEvent({
          type: 'move',
          tag: 'CURSOR',
          text: `Position: ${e.clientX}, ${e.clientY}`,
          time: now
        });
      }, true);

      window.recordEvent = (data) => {
        window.onNativeEvent(data);
      };
    });

    // ── Unified Page Monitoring ──────────────────
    function monitorPage(page) {
      if (!page) return;

      // Track navigation for coverage
      page.on('framenavigated', (frame) => {
        if (frame === page.mainFrame()) {
          const data = { type: 'navigation', url: page.url(), time: Date.now() };
          if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('track-event', data);
        }
      });

      // Track console errors
      page.on('console', msg => {
        if (msg.type() === 'error') {
          const data = { type: 'error', text: msg.text(), time: Date.now() };
          if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('track-event', data);
        }
      });

      // Track network failures
      page.on('requestfailed', request => {
        const data = { type: 'network-fail', text: `${request.method()} ${request.url()} - ${request.failure()?.errorText}`, time: Date.now() };
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('track-event', data);
      });

      // Update activePage reference to the most recent interaction
      page.on('bringtofront', () => {
        activePage = page;
      });

      // Handle page closure
      page.on('close', () => {
         if (activePage === page) activePage = null;
      });
    }

    // Expose binding to bridge Playwright -> Node -> Main Window (Shared Context)
    await activeContext.exposeBinding('onNativeEvent', (source, data) => {
       if (mainWindow && !mainWindow.isDestroyed()) {
         mainWindow.webContents.send('track-event', data);
       }
    });

    // Handle initial page
    activePage = await activeContext.newPage();
    await monitorPage(activePage);

    // CRITICAL: Handle New Tabs / Windows
    activeContext.on('page', async (newPage) => {
      console.log("New tab detected - attaching trackers");
      await monitorPage(newPage);
      activePage = newPage; // Focus follows new tab
    });

    // End session when browser is closed
    activeBrowser.on('disconnected', () => {
      console.log("Browser closed - ending tracking");
      if (win && !win.isDestroyed()) {
        win.webContents.send('tracking-ended');
      }
      activeBrowser = null;
      activePage = null;
    });

    await activePage.goto(url);
    return { success: true };
  } catch (error) {
    console.error('Playwright Error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('take-screenshot', async () => {
  if (!activePage) return { success: false, error: 'No active session' };
  
  try {
    const buffer = await activePage.screenshot({ fullPage: false });
    const base64 = buffer.toString('base64');
    return { success: true, data: `data:image/png;base64,${base64}` };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.on('stop-testing', async () => {
  if (activeBrowser) {
    await activeBrowser.close();
    activeBrowser = null;
    activePage = null;
  }
});
