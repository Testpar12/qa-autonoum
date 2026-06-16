# Sentinel QA

**Internal Autonomous Web QA Platform**

> Reduce manual QA effort by 40%+ through automated visual, structural, and functional validation.

---

## Quick Start

### Prerequisites

- Node.js 18+
- Docker (for MongoDB)

### 1. Start MongoDB

```bash
docker compose up -d
```

### 2. Start Backend

```bash
cd backend
npm install
npm run dev
```

Backend runs at `http://localhost:4000`

### 3. Start Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`

---

## Architecture

| Component | Tech |
|---|---|
| Backend | Node.js + TypeScript + Express |
| Automation | Playwright |
| Database | MongoDB + Mongoose |
| Image Diff | Pixelmatch |
| Frontend | React 18 + TailwindCSS |
| Dev Server | Vite |

---

## Project Structure

```
sentinel-qa/
├── backend/          # API + Test engines
│   └── src/
│       ├── engines/  # Visual, Layout, Functional testing
│       ├── models/   # MongoDB schemas
│       ├── routes/   # REST API endpoints
│       └── services/ # Orchestrator, Artifact Manager
├── frontend/         # Dashboard UI
│   └── src/
│       ├── components/  # Reusable UI components
│       ├── hooks/       # Custom React hooks
│       ├── pages/       # Route pages
│       └── services/    # API client
├── docs/             # PRD and documentation
└── docker-compose.yml
```

---

## Documentation

- [Product Requirements Document](docs/PRD.md)
