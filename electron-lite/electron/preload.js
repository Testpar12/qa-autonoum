const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sentinelAPI', {
  startTesting: (url, browserType = 'chromium') => ipcRenderer.invoke('start-testing', { url, browserType }),
  stopTesting: () => ipcRenderer.send('stop-testing'),
  takeScreenshot: () => ipcRenderer.invoke('take-screenshot'),
  onTrackEvent: (callback) => ipcRenderer.on('track-event', (event, data) => callback(data)),
  onTrackingEnded: (callback) => ipcRenderer.on('tracking-ended', () => callback()),
});
