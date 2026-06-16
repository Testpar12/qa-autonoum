# 📘 PRODUCT REQUIREMENTS DOCUMENT (PRD)

## Product Name

**Sentinel QA**
*Internal Autonomous Web QA Platform*

---

## 1. Vision

Sentinel QA is an internal automation engine designed to reduce manual QA effort by at least 40% through automated visual, structural, and functional validation before human review.

The system acts as a **pre-QA gatekeeper**, ensuring development quality standards are enforced before projects reach manual QA.

---

## 2. Problem Statement

Current QA challenges:

- 60–70% of issues are spacing and font inconsistencies
- Multiple QA → Dev → QA cycles
- Manual UI validation consumes 2–3 hours per small site
- Inconsistent enforcement of design system
- Repetitive functional testing
- Multiple projects daily → context switching overhead

Manual QA is acting as quality enforcement instead of risk validation.

---

## 3. Goals & Success Metrics

### Primary Goal

Reduce manual UI validation time by 40–60%.

### Secondary Goals

- Reduce QA cycles by 30%
- Catch 80% of spacing/layout issues before manual QA
- Reduce regression errors in revisions
- Standardize dev → QA handoff

### Success Metrics (Measured Monthly)

| Metric | Target |
|---|---|
| Avg manual QA hours per project | ↓ 40–60% |
| % of issues caught by automation | ≥ 80% |
| QA cycle count per project | ↓ 30% |
| Time from dev completion → QA approval | ↓ 50% |

---

## 4. Target Users

### Primary Users

- QA Engineers
- QA Lead

### Secondary Users

- Developers
- Project Managers

---

## 5. Product Scope

### MVP Scope (Phase 1 – Core Efficiency Focus)

#### 1. Visual Regression Testing

- Baseline screenshot capture
- Automated pixel comparison
- Diff highlighting
- Mask dynamic elements

#### 2. Layout & Structural Analysis

- Horizontal scroll detection
- Overlap detection
- Inline CSS detection
- Non-design token usage detection

#### 3. Functional Automation

- Form submission validation
- Basic navigation testing
- Broken link detection
- JS console error detection

#### 4. Mobile Responsiveness

- Predefined viewport tests (iPhone, iPad, Desktop)

#### 5. Dev Handoff Gate

- Cannot mark project "Ready for QA" if critical automation failures exist

---

### Phase 2 (After Proven ROI)

- Scheduled nightly regression
- CI/CD integration
- Role-based access
- Cloud storage for artifacts
- AI-based diff classification

---

## 6. Non-Goals (For Now)

- Public SaaS launch
- Cross-browser expansion beyond Chromium
- Enterprise compliance reporting
- Advanced AI test generation
- Complex multi-user hierarchy

> **Focus = Efficiency, not expansion.**

---

## 7. System Architecture Overview

### Backend

- Node.js + TypeScript
- Playwright automation engine
- MongoDB for test logs
- Image diff via Pixelmatch

### Frontend

- React 18
- TailwindCSS
- Real-time run monitoring
- Diff viewer
- Screenshot viewer

### Storage

- Local artifact storage (MVP)
- Optional cloud later

---

## 8. Updated QA Workflow

### Old Flow

```
Dev → QA → Issue sheet → Dev → QA → Client → QA
```

### New Flow

```
Dev completes work
  → Runs Sentinel QA
  → Fixes automation failures
  → Submits with automation report
  → QA reviews diff + edge cases only
  → Client preview
  → Final regression run
```

> Manual scanning eliminated. QA becomes validator, not inspector.

---

## 9. Rollout Plan (60 Days)

### Phase 1 (Weeks 1–3)

- Pilot on 3 small projects
- Measure manual QA time baseline
- Track issue distribution

### Phase 2 (Weeks 4–6)

- Enforce automation before QA
- Refine diff masking
- Remove noisy failures

### Phase 3 (Weeks 7–8)

- Full internal adoption
- Define enforcement policy
- Monthly QA performance tracking

---

## 10. Branding & Visual Identity System

### Brand Name: Sentinel QA

> **Sentinel** = Guardian. Gatekeeper. Watchtower.
> Represents automated vigilance before human review.

### Brand Personality

- Analytical
- Precise
- Systematic
- Trustworthy
- Quietly powerful

### Color Scheme

| Role | Color | Hex |
|---|---|---|
| Primary – Deep Navy | █ | `#0F172A` |
| Secondary – Electric Blue | █ | `#2563EB` |
| Accent – Emerald Green | █ | `#10B981` |
| Warning – Amber | █ | `#F59E0B` |
| Critical/Error – Red | █ | `#EF4444` |
| Background – Soft Gray | █ | `#F8FAFC` |
| Dark Mode Background | █ | `#0B1220` |

### UI Style Guidelines

- Clean dashboards
- Grid-based layout
- Monospace font for logs (JetBrains Mono)
- Sans-serif for UI (Inter)
- Minimal animation
- Clear severity badges

### Logo Concept

Minimal shield icon with subtle pixel-grid inside, symbolizing **Protection + Visual Testing**.

### Tone of Voice

- Direct
- Data-driven
- No fluff
- Focused on measurable improvement

> *"Manual QA time reduced by 47% this month."*
> *"83% of layout issues caught before QA."*

---

## Risk Assessment

| Risk | Mitigation |
|---|---|
| Devs bypass automation | Enforce handoff gate – block "Ready for QA" status |
| QA doesn't trust results | Run parallel with manual QA for 2 weeks, show accuracy |
| No maintenance ownership | Assign dedicated QA engineer as Sentinel owner |
| False positives noise | Tunable thresholds + mask system for dynamic content |
| Scope creep | Strict MVP boundary – no Phase 2 features until ROI proven |

---

*Document Version: 1.0*
*Created: February 14, 2026*
*Status: Pending strategic direction decision (Option A vs Option B)*
