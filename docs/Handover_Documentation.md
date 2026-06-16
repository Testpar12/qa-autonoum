# Sentinel QA: Technical Handover & Architectural Workflow

This document provides a comprehensive overview of **Sentinel QA**, detailing what the platform is, how it was built, its core technical workflow, and the fundamental reasons (5 Whys) for its existence. It serves as the primary artifact for project handover.

---

## 1. What is Built?

**Sentinel QA** is an internal **Autonomous Web QA Platform** designed to act as a rigorous "pre-QA gatekeeper." Its primary purpose is to automatically validate UI layouts, visual consistency, and foundational functionality before a human QA engineer ever sees the build. 

By catching spacing issues, structural overflows, inline CSS violations, and broken functionality early, Sentinel QA reduces the manual QA effort by at least 40% (target 40-60%) and ensures that developers submit higher-quality builds.

### Key Capabilities
- **Visual Regression Testing**: Captures baseline screenshots across multiple viewports and compares them against current builds using pixel-level matching. It preserves specific viewport heights to prevent `vh` CSS unit breakage while allowing width adjustments.
- **AI Responsive Auditing & Insights**: Uses a Vision Language Model (Google Gemini Flash) to holistically analyze the whole page for mobile layout bugs, UX flaws, and unstacked rows, providing structured issue lists with targeted red-box bounding coordinates (`[ymin, xmin, ymax, xmax]`). This feature includes a high-visibility toggle on the dashboard.
- **Responsive Layout & Structural Analysis**: Automatically performs a comprehensive audit across standard viewports. Detects horizontal scroll overflows, overlapping DOM elements, inaccessible touch targets, and enforces CSS design token consistency.
- **Functional Automation**: Inspects the DOM for broken links, captures critical browser console errors, and validates that form elements are fundamentally sound.
- **Global Project Health Status**: A sophisticated status engine that doesn't just look at the latest test run, but aggregates *all* outstanding issues (manual and automated). A project only achieves a "PASS" when 100% of issues are resolved. Includes bulk operations like "Resolve All".
- **Sentinel Desktop Client**: A standalone, bundled Windows `.exe` application built with Electron, allowing users to run the platform locally outside of a browser.
- **Secure Access & Configuration**: Implements Role-Based Access Control (RBAC), operates as a closed system (registration disabled with a password visibility toggle), and includes an unlocked centralized App Configuration module for administering settings.

---

## 2. How is it Built?

The system is built as a monolithic repository spanning a modern Node.js/React stack, with a companion Electron desktop application.

### Architecture & Tech Stack
- **Backend Core**: Node.js, TypeScript, and Express.js handle API requests and job orchestration.
- **Automation Engine**: Playwright is used to drive headless Chromium browsers across configured viewports, interacting with the DOM to extract layout properties and screenshots.
- **Image Intelligence & Storage**: `pixelmatch` algorithm is utilized to detect visual discrepancies. The platform leverages remote storage, specifically optimized to cut **DigitalOcean** outbound data costs handling baseline and diff images.
- **AI Insight Engine**: Integrated with `geminiService` to communicate with Google's Gemini Flash.
- **Database**: MongoDB (via Mongoose schemas) stores configuration data (`Project`, pages, viewports, tokens) and histories of executions (`TestRun`, `TestResult`).
- **Frontend Dashboard**: A React 18 application built with Vite and TailwindCSS provides the dashboard UI. It features robust error handling for file uploads and dynamic project uniqueness validation.
- **Sentinel Desktop (electron-lite)**: An optimized Electron wrapper for the frontend and API, structured for optimized asset bundling and resolving previous heavy disk/mmap usage errors during Windows installer builds natively resolving missing application icons.

---

## 3. Complete Technical Workflow

The execution of a QA run is managed primarily by the **`runOrchestrator.ts`**. When a test is triggered for a `Project`, the workflow is as follows:

```mermaid
graph TD
    A([Trigger TestRun]) --> B[Initialize & Load Project]
    B --> C[Fetch Active Pages]
    C --> D{Iterate Active Pages}
    
    D -->|Next Page| E[Page Execution Phase]
    
    %% Visual Execution
    E --> F{Visual Module Enabled?}
    F -->|Yes| G{Check for Baselines}
    G -->|No| H[Capture Fixed-Height Baseline Screens]
    G -->|Yes| I[Capture Current Page Screenshots]
    I --> J[Pixelmatch Visual Diffing]
    J -->|Differences Found| K[Generate AI Insights via Gemini Flash]
    J -->|No Differences| L[Log Visual Results]
    K --> L
    
    L --> M
    F -->|No| M{Layout Module Enabled?}
    H --> M
    
    %% Layout Execution
    M -->|Yes| N[Detect Scroll Overflows]
    N --> O[Detect Element Overlaps]
    O --> P[Audit CSS against Design Tokens]
    P --> Q[Log Layout Results]
    Q --> R
    M -->|No| R{Functional Module Enabled?}
    
    %% Functional Execution
    R -->|Yes| S[Check Broken Links]
    S --> T[Capture Console Errors]
    T --> U[Inspect Form Integrity]
    U --> V[Log Functional Results]
    V --> W
    R -->|No| W[End Page Execution]
    
    W --> D
    
    %% Aggregation
    D -->|All Pages Finished| X[Aggregate System Test Results]
    X --> Y{Global Unresolved Issues > 0?}
    Y -->|Yes| Z[Status: Fail / IsBlocking: True]
    Y -->|No| AA[Status: Pass/Warning]

    classDef terminal fill:#0F172A,stroke:#333,stroke-width:2px,color:#fff;
    classDef process fill:#1E293B,stroke:#333,stroke-width:1px,color:#fff;
    classDef condition fill:#334155,stroke:#333,stroke-width:1px,shape:rhombus,color:#fff;
    
    class A,Z,AA terminal;
    class B,C,E,H,I,J,K,L,N,O,P,Q,S,T,U,V,W,X process;
    class D,F,G,M,R,Y condition;
```

### Phase 0: Initialization & Setup
1. A new `TestRun` record is created for the target `Project`.
2. The Orchestrator fetches all **active pages/routes** from the project's configuration (defaulting to `/` if none exist).
3. The Orchestrator iterates through every active page, executing chosen testing modules (Visual, Layout, Functional).

### Phase 1: Visual Regression Module
1. **Baseline Assessment**: The Orchestrator queries the remote/local artifact manager. If no baseline screenshots exist for the page/viewports, it drives Playwright to capture the UI and saves them as baselines. *Note: Viewport height is strictly preserved to prevent breaking elements sized with `vh`.*
2. **Current Capture**: Assumes baselines exist. Playwright navigates to the URL, applies dynamic masks, and captures the current viewport.
3. **Diff Generation & AI Analysis**: `compareScreenshots` generates a visual diff. If the mismatch percentage is above 0, the engine forwards the baseline, current, and diff images to `insightEngine.ts` to generate descriptive, structured AI analysis using Gemini Flash. 
4. **Result Logging**: A `TestResult` is recorded with the diff images, severity, mismatch percentage, and the Markdown structured `aiInsight`.

### Phase 2: Layout Analysis Module
1. **Scroll Detection**: Playwright evaluates the DOM to identify elements causing horizontal scrolling/overflow on mobile/desktop.
2. **Overlap Detection**: Calculates the bounding boxes of actionable elements to ensure readability and discoverability, flagging overlapping clickable regions.
3. **CSS Auditing**: Inspects computed styles against the Project's approved Design Tokens.
4. **Result Logging**: Layout issues generate actionable selectors for developers.

### Phase 3: Functional Testing Module
1. **Link Verification**: Extracts all `<a>` tags and independently verifies URL reachability.
2. **Console State**: Captures and analyzes browser console output injected during page load for critical JS exceptions or CORS issues.
3. **Form Integrity**: Specifically identifies standard `<form>` wrappers and verifies standard functionality requirements.
4. **Result Logging**: Results are logged into MongoDB to form the final overview.

### Phase 4: Aggregation, Status & Decisioning
1. **Global Issue Calculation**: The Orchestrator calculates total issues, critical flags, and warnings across *all* project runs.
2. **Strict Pass/Fail Gate**: If any unresolved issues exist (including manually flagged ones), the overarching Project status evaluates to `FAIL`. A `PASS` requires 100% completion of all detected issues.
3. **Bulk Resolution Intercept**: The system natively supports bulk operations (e.g., "Resolve All") from the UI, which instantly trigger backend recalculations to securely update the `lastRunStatus` and overarching project viability.

---

## 4. The 5 Whys: RCA for Sentinel QA

**The Problem**: Manual QA cycles were taking too long, were too repetitive, and developers consistently handed off builds with easily preventable UI/spacing/functional regressions.

1. **Why is manual QA effort consuming 2-3 hours per small site?**
   *Because QA engineers are manually clicking through every page across multiple devices, visually searching for spacing, font inconsistencies, and regression errors.*
2. **Why are QA engineers performing these repetitive, low-value manual checks?**
   *Because 60-70% of the issues submitted by developers in the initial handoff are basic UI mismatches and regressions that were not caught during development.*
3. **Why are developers handing off builds with these basic UI regressions?**
   *Because they lack a standardized, frictionless "gatekeeper" tool to automatically audit their work across all responsive viewports and project design guidelines before submission.*
4. **Why do they lack an automated gatekeeper tool?**
   *Because existing end-to-end automation tools (like Cypress or raw Playwright) require significant setup per project, custom test writing, and are hard to scale rapidly across a fast-paced agency/internal workflow handling many small sites daily.*
5. **Why is Sentinel QA the exact solution we built?**
   *Because an internal, zero-configuration autonomous engine allows developers and QA teams—whether via the web platform or the standalone **Sentinel Desktop Client**—to trigger standardized visual, layout, and functional audits out-of-the-box. Sentinel QA acts as a pre-QA gatekeeper, mathematically enforcing baseline quality so manual QA can focus on complex UX and edge-case testing, thereby reducing total lifecycle effort by 40-60%.*
