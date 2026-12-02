# TwinForge — 3D Smart Factory & AWS IoT TwinMaker Digital Twin

TwinForge is a web-based 3D Smart Factory Simulation built with **React Three Fiber**, **Three.js**, **TypeScript**, **Zustand**, **Recharts**, and a **Node.js + MQTT** simulator service designed for **AWS IoT TwinMaker** digital twin integration.

## Current Progress (Phases 1–4 Complete)

- **Phase 1 — Interactive 3D Smart Factory (`/factory`)**:
  - `44m × 32m` industrial warehouse with concrete floor, grid, AGV lanes, walls, overhead trusses, high-bay lighting, and realistic shadows.
  - Box generator, animated slatted conveyor belt, optical RGB scanner gantry (`SIMULATED_RGB`) + rejection bay, automated loading arm, autonomous truck (`AGV-Titan 01`) with rotating wheels & headlights, 4 colour storage zones (Red, Blue, Green, Yellow), EV charging bay, and control station.
  - Orbit, Zoom/Pan, Top View, Isometric, and Follow-Truck camera modes plus clickable 3D object inspector panels.
- **Phase 2 — Autonomous Sorting & A\* Truck Engine**:
  - Full box lifecycle (`CREATED → ON_CONVEYOR → RESCANNING/SCANNED → WAITING_FOR_TRUCK → IN_TRANSIT → DELIVERED / REJECTED`).
  - `2m` grid A\* pathfinding, dynamic aisle obstacle avoidance & mid-route recalculation, multi-box pickup/delivery, zone capacity checks, battery drain, auto-charging, and critical `<= 5%` cutoff.
- **Phase 3 — Admin Panel, Analytics, Faults & RBAC (`/admin/*`)**:
  - Routes: `/admin/dashboard`, `/admin/machines`, `/admin/truck`, `/admin/inventory`, `/admin/alerts`, `/admin/analytics`, `/admin/settings`, `/admin/login`.
  - Live machine & truck controls, 2D A\* route map, colour-wise inventory & delivery ledger, fault simulation (`CONVEYOR_JAM`, `SCANNER_FAILURE`, `TRUCK_FAILURE`, `LOW_BATTERY`, `BLOCKED_PATH`), Recharts analytics, and mock RBAC (`admin`, `operator`, `viewer`).
- **Phase 4 — Backend Simulator Service & MQTT Device Shadows (`apps/simulator`)**:
  - Shared deterministic engine (`packages/sim-engine`), REST + WebSocket bridge (`:4000`), interval (`1 Hz`) + event-driven telemetry publisher, and AWS IoT Core compatible `desired` / `reported` Device Shadows over MQTT (local in-memory bus by default, or external broker via `MQTT_BROKER_URL`).

## Monorepo Structure

```text
twinforge/
├── apps/
│   ├── web/            # React + R3F + Tailwind + Recharts frontend
│   └── simulator/      # Node.js + TypeScript MQTT & WebSocket simulator
├── packages/
│   ├── shared-types/   # Shared TypeScript contracts
│   └── sim-engine/     # Deterministic headless simulation & A* engine
├── infrastructure/     # AWS CDK, IoT Core, SiteWise, TwinMaker, Lambda (Phase 5–6)
└── docs/               # Architecture & Implementation Plan
```

## Quick Start

### Option A: Local In-Browser Simulation (Fastest)
```bash
npm install
npm run dev
```
Open `http://localhost:5173`.

### Option B: Backend Simulator + MQTT + Frontend
Run in two terminals:
```bash
# Terminal 1 — Node.js + MQTT + WebSocket simulator (port 4000)
npm run dev:sim

# Terminal 2 — React 3D frontend (port 5173)
npm run dev
```
Then open `/admin/settings` and click **Connect Backend Simulator**.

### Demo RBAC Credentials (`/admin/login`)
- `admin` / `admin123` (`ADMIN`)
- `operator` / `op123` (`OPERATOR`)
- `viewer` / `view123` (`VIEWER`)

## Verification Commands

```bash
npm run typecheck
npm run test
npm run build
```

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
