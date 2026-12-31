# Old Alex Coaching Hub — Current State System Audit & Architectural Baseline

**Target Organization:** Old Alexandra Hockey Club (Milltown, Dublin 6, Ireland)  
**Primary User Persona:** Director of Coaching / Head of Youth & Player Development  
**Last Verified:** Pre-Season Hardening Release (P0–P4 Fix List, 31 Dec 2026)  
**Scope:** Verified Codebase Architecture, Data Model, Operational Workflows, Security/PWA Posture & Future Roadmap

---

## 1. Verified Architectural Status

This document reflects the verified, stabilized v2 production baseline of the project:

- ✅ **Zustand 5 State Architecture**: Authoritative store (`useAppStore`) with 8 domain slices (`slots`, `coaches`, `drills`, `fixtures`, `operations`, `navigation`, `ui`, `preferences`) and memoized selectors.
- ✅ **Date-Scoped Full-Pitch Conflict Engine**: `selectors.ts` scopes conflicts and readiness to `selectedDate`, checks minute-level interval overlaps, expands full-pitch home matches (`Pitch 1 (Full)` → `p1n` & `p1s`; `Pitch 2 (Full)` → `p2n` & `p2s`), and strictly isolates away sessions (`isAway` / `pitchSectorId: 'away'`).
- ✅ **Defensive Local-First Persistence**: `LocalStoragePersistenceAdapter` + `migration.ts` preserve 100% of `oldalex_*` keys, persist notifications, guard against non-array/corrupt JSON on startup, and support full JSON/Google Drive backup & restore (including `attendance` and `customSundayTemplates`).
- ✅ **Lightweight Native Hash Routing**: Zero-dependency hash URL synchronization (`#/timetable`, `#/fixtures`, `#/coaches`, etc.) preserves the active tab across browser refreshes and Back/Forward navigation.
- ✅ **Pitchside Ergonomics & Accessibility**: Mobile `BottomNavBar` ($\ge 48\text{px}$ touch targets), live `PitchsideCockpitHUD`, Web Audio referee whistle, Screen Wake Lock, WCAG pinch-to-zoom enabled, local calendar date parsing (no UTC off-by-one drift), stacked collision cards in `TimetableMatrixGrid`, and hardened `.sun-mode` daylight contrast on solid accent buttons.
- ✅ **Security, Privacy & PWA Hardening**: HTML entity escaping (`escapeHtml`) across all printable PDF/email HTML templates, production guard on `window.__store`, zero hardcoded personal emails or live sheet URLs in source (`localStorage` + optional `VITE_*` env defaults), subpath-safe `manifest.json` and `sw.js` (`old-alex-hub-v5`) for GitHub Pages `./` hosting.
- ✅ **CI-Gated Automated Test Suite**: **26 test files, 172 passing tests** (100% offline/mocked, including 94 verified drills with Leinster competencies and 1-click away match projection) enforced by `.github/workflows/deploy.yml` alongside `npm run lint` (`tsc --noEmit`) before production build and deploy.
- ✅ **Pre-Season Trust & Safety Hardening (P0–P4)**: Retired default Director PIN (`''` until a private 4–8 digit PIN is set; default retired PIN rejected), verified public IE Emergency EAP numbers (`999`, `(01) 221 4000`, `(01) 409 6100`) with unverified warnings & inline edit/verify for club contacts and AED, cleared prefilled review/incident/demo defaults, canonical selected-Sunday reconciliation (no cross-date fallbacks), stable-key dedupe + pre-commit import diffs, `UNKNOWN` default coach availability, derived slot durations (`computeSlotDurationMinutes`), Drive sync status & conflict checks (`Not Connected — Local Only` when signed out), Director-PIN-gated player roster/medical privacy with CSV/TSV import, `TBC`/empty fixture assignment defaults with inline coach/umpire controls and change alerts, default drill attachment, fixed Blitz creation modal, deduplicated Pitch Companion sector strip + scaled plan durations, unified alerts drawer, interactive Season Overview phase sign-offs, persisted Kit Shed ice-pack/missing-kit inventory, Drill Library card/filter polish, `All Squads` Attendance default, and date-labeled Export Hub selectors.

---

## 2. Technology Stack & Footprint

- **Framework:** React 19 + TypeScript (`strict: true`)
- **Build & Test:** Vite 8 (`base: './'`), Tailwind CSS v4, Vitest 5
- **State & Icons:** Zustand 5, `lucide-react` (zero unused backend/AI dependencies)
- **Authoritative Milltown Pitch Model (5 Sectors):**
  - `p1n` (`P1N`) — Pitch 1 North (Main Astro, Pavilion End)
  - `p1s` (`P1S`) — Pitch 1 South (Main Astro, Dodder End)
  - `p2n` (`P2N`) — Pitch 2 North (School Side)
  - `p2s` (`P2S`) — Pitch 2 South (Far Side)
  - `p3` (`Pitch 3`) — Pitch 3 Training Cage & GK Zone
  - `away` — Off-site away matches (isolated from all Milltown pitch collisions and utilization metrics)

---

## 3. Core Operational Views & Tools

1. **Dashboard View (`#/dashboard`)**: Live Sunday Pitchside Cockpit ("Now on Turf" / "Next Wave Up"), date-scoped readiness metrics, pitch utilization gauge, conflict alerts, and Sunday morning checklist.
2. **Sunday Timetable (`#/timetable`)**: 5-sector Spatial Pitch Matrix (with visible stacked collision cards) + Chronological Timeline, Away Fixtures isolation panel, weather delay timing shifts, master blueprints, and CSV/Sheets import.
3. **Player Attendance & Safety (`#/attendance`)**: Squad roll call, mandatory mouthguard/shinguard verification, medical notes, and emergency contact fast-dial.
4. **Weekly Planner (`#/planner`)**: Monday–Sunday weekly overview and template scheduling.
5. **Fixtures & Matchday Hub (`#/fixtures`)**: Leinster League/Cup/Friendly schedules, CORS-safe Google Sheets CSV sync (`gviz`) + paste/CSV importer, ranked-team merge deduplication, full-pitch conflict alerts, and quick scorer.
6. **Drill Library (`#/drills`)**: Curated Leinster curriculum drills, Tactical Whiteboard sketcher, and Animated Drill Playback Studio.
7. **Coach Roster & Availability (`#/availability` / `#/coaches`)**: 31-coach roster, weekly availability tracking, and overlap-safe Smart Auto-Assign honoring `MORNING_ONLY`/`AFTERNOON_ONLY`.
8. **Kit Shed & First Aid (`#/kitshed`)**: Sector gear bag tracking and First Aid incident logbook.
9. **Session Reviews (`#/reviews`)**: Post-training debrief log and weekly coaching carry-forward priorities.
10. **Blitz Tournament Engine (`#/blitz`)**: Round-robin schedule generator and live standings table.
11. **Season Overview (`#/season`)**: Leinster macro-phase roadmaps and Sunday calendar.

---

## 4. Remaining Strategic Opportunities (Future Milestones)

Items intentionally deferred beyond v2 stabilization:

1. **Timetable Undo / Redo Command Stack**: In-memory undo/redo for weather timing shifts, slot deletions, and coach swaps.
2. **Eliminate Remaining Prop Drilling in `App.tsx`**: Have primary tab views subscribe selectively to Zustand slices rather than passing top-level slice arrays from `App.tsx`.
3. **Component Decomposition of Remaining Large Views**: Further modularize `LeinsterFixturesImportModal.tsx`, `ScheduleImportModal.tsx`, `FixturesView.tsx`, and `TacticalWhiteboard.tsx`.
4. **Dynamic Squad Configuration**: Evolve `AgeGroup` from a static union into user-configurable club squads if boys' or additional development squads are added.
5. **Optional Multi-Device Sync**: Only if explicitly approved in future (strictly out of scope under current local-first principles).

---

## 5. Explicitly Out of Scope ("Do Not Build")

- Parent-facing login portal or user accounts
- In-app real-time chat backend (WhatsApp deep links remain preferred)
- GPS / wearable telemetry
- Video hosting / streaming pipelines
- E-commerce / club merchandise store
- Remote database / SaaS multi-tenancy or unrequested AI integrations
