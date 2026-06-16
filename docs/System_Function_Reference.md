# Sentinel QA: System Function Reference

This document provides a detailed, component-by-component breakdown of the functions bridging the Backend, Frontend, and Electron Desktop Application within the Sentinel QA platform.

---

## 1. Backend Core Functions (`backend/src`)

The Backend is the central nervous system, built on Node.js/Express, orchestrating all database rules, API endpoints, and test engines.

### 1.1 Core API Routes (`/routes`)
- **`auth.ts`**: Manages secure user JWT authentication, handling login requests and enforcing the closed-system registration model.
- **`projects.ts`**: Handles CRUD operations for Projects. Crucially, it manages the unique validation logic and maintains the overarching Project state (the Global Status logic: PASS requires 100% resolution).
- **`baselines.ts`**: Interfaces with uploaded baseline screens and viewport configurations.
- **`runs.ts`**: Triggers and manages autonomous `TestRun` jobs. Captures the execution status per project.
- **`results.ts`**: Fetches, filters, and records discrete `TestResult` outcomes (including bulk status updates like "Resolve All").
- **`tasks.ts`**: Manages manual tasks (e.g., SEO checklists or custom testing tasks) linked per user/project.
- **`users.ts`**: Exposes Role-Based Access Control (RBAC) definitions and profile management.

### 1.2 Orchestration Services (`/services`)
- **`runOrchestrator.ts`**: The main execution engine. It accepts a `Project`, queries active routes, and triggers the configured testing modules iteratively. It compiles the global output.
- **`workerManager.ts` & `runWorker.ts`**: Distributed execution management handling the Playwright headless browser instance securely.
- **`artifactManager.ts` & `s3Manager.ts`**: Synchronizes files between local temp storage and the remote DigitalOcean Spaces buckets to minimize outbound data costs and streamline image storage.
- **`scoreCalculator.ts`**: Analyzes the returned metrics across visual and layout analyses to assign risk or impact scores.

### 1.3 Test Engines (`/engines`)
- **`visual/`**: Utilizes `pixelmatch` to generate diff overlays. Strictly enforces fixed-height viewports to prevent breaking `vh` sizes during baseline captures. Passes difference thresholds to the AI analysis engine.
- **`ai/` (via `insightEngine.ts`)**: Proxies the baseline, current, and diff visual assets to Google Gemini Flash. Produces markdown-structured issues with `[ymin, xmin, ymax, xmax]` bounds for visual highlighting.
- **`layout/`**: Injects JavaScript context via Playwright to detect horizontal oversizing (`scrollWidth`), DOM overlaps, and validates runtime computed styles against configured design tokens.
- **`functional/`**: Analyzes outbound `<a href>` linkages for 40x/50x errors, extracts injected console errors (JS/CORS), and checks `<form>` structures.

---

## 2. Web Frontend Functions (`frontend/src`)

A responsive React 18 / Vite application serving as the operational dashboard.

### 2.1 Core Pages (`/pages`)
- **`DashboardPage.tsx`**: Displays the aggregated high-level view of all Active Projects, presenting their recalculated Global Status (PASS/FAIL) and historical trends.
- **`ProjectDetailPage.tsx`**: The deepest operational view for a single project. Embeds the AI insight toggle, houses the bulk "Resolve All" action, and provides deep linking into specific test run diffs.
- **`Login.tsx` & `ProfilePage.tsx`**: Security gateways. Includes the simple UX toggles ("show password") while omitting open external registration flows.
- **`TeamPage.tsx`**: The execution center for Role-Based Access Control configuration.

### 2.2 Reusable Components (`/components`)
- **`projects/` & `runs/`**: Render complex data tables and timeline structures with color-coded status elements reflecting backend validation.
- **`results/`**: Features the Diff-Viewer, allowing side-by-side or overlaid inspection of visual regressions alongside Gemini Flash spatial highlights.
- **`common/` & `layout/`**: Defines the shared Navigation headers, including the top-level AI toggle switch, and responsive wrappers framing the dashboard logic.

### 2.3 Services & State (`/services`)
- **`api.ts`**: The Axios abstraction layer standardizing request interception, JWT token headers, error handling (catching duplicate project errors), and serializing structured payloads to the Express backend.

---

## 3. Sentinel Desktop Client (`electron-lite/`)

The Electron application seamlessly packages the backend routing logic and the web frontend view into an encapsulated `.exe` for Windows, minimizing overhead and allowing standalone offline execution.

### 3.1 Main Electron Processes (`/src/main.ts` or equivalent)
- **Window Management**: Bootstraps the Chromium window securely, framing local file paths or server ports directly into the React view.
- **System Resource Handling**: Mitigates `mmap` errors by controlling memory allowances during the asset bundling and loading phases. Handles native OS application branding and icons.

### 3.2 Client Integration (`/src/App.tsx` & `/services/` / `/hooks/`)
- **Native Routing Wrapper**: Consumes similar `api.ts` structures as the frontend but natively injects them into desktop boundaries.
- **Local Interception**: Where required, routes API commands directly to local database structures or lightweight server processes, utilizing native OS bindings.
- **State Hooks & Context (`/context`)**: Global state providers resolving persistent data, like local configurations and session storage across desktop application restarts.

---

This document represents the current structural and functional taxonomy of Sentinel QA, bridging the autonomous execution layers to the end-user interfaces.
