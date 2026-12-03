# TwinForge — 3D Smart Factory & AWS IoT TwinMaker Digital Twin

TwinForge is a web-based 3D Smart Factory Simulation built with **React Three Fiber**, **Three.js**, **TypeScript**, **Zustand**, **Recharts**, and a **Node.js + MQTT** simulator service designed for **AWS IoT TwinMaker** digital twin integration.

- **GitHub Repository:** `https://github.com/yahoosadaf23-creator/twinforge`

## Implemented Capabilities (Phases 1–4 + Light UI & Dual Auth)

- **Light-Theme Warehouse Management UI & 3D Scene (`/factory`)**:
  - Daylight industrial warehouse (`#F4F7FB` workspace, `#FFFFFF` KPI cards, collapsible `Scene Controls` sidebar, contextual right object inspector, and bottom simulation control dock).
  - `44m × 32m` light-grey concrete floor, 2m navigation grid, off-white/light-grey insulated walls, metallic conveyor belt with animated slats, optical RGB scanner gantry (`SIMULATED_RGB`) + rejection bay, automated loading arm, high-contrast AGV truck (`AGV-Titan 01`) with rotating wheels & headlights, 4 colour storage zones (Red, Blue, Green, Yellow) with pallet racks, EV charging bay, and control station.
  - Camera presets (`Isometric`, `Top View`, `Free Orbit`, `Follow Truck`) and live clickable 3D object inspector panels.
- **Autonomous Sorting & A\* Truck Engine**:
  - Full box lifecycle (`CREATED → ON_CONVEYOR → RESCANNING/SCANNED → WAITING_FOR_TRUCK → IN_TRANSIT → DELIVERED / REJECTED`).
  - `2m` grid A\* pathfinding, dynamic aisle obstacle avoidance & mid-route recalculation, multi-box pickup/delivery, zone capacity checks, battery drain, auto-charging, and critical `<= 5%` cutoff.
- **Admin Operations Console & Analytics (`/admin/*`)**:
  - Routes: `/admin/dashboard`, `/admin/machines`, `/admin/truck`, `/admin/inventory`, `/admin/alerts`, `/admin/analytics`, `/admin/settings`.
  - Live machine & truck controls, 2D A\* warehouse route map, colour-wise inventory & delivery ledger, fault simulation (`CONVEYOR_JAM`, `SCANNER_FAILURE`, `TRUCK_FAILURE`, `LOW_BATTERY`, `BLOCKED_PATH`), and **Recharts** throughput/latency analytics.
- **Separate User & Admin Login Portals + RBAC**:
  - **User / Operator Portal (`/login`)**: `OPERATOR` and `VIEWER` login redirecting to `/factory`.
  - **Administrator Portal (`/admin/login`)**: Restricted `ADMIN` login redirecting to `/admin/dashboard`.
  - Protected via `RoleGuard` route checks with clear header indicators (`LOCAL SIMULATION`, `BACKEND SIMULATOR`, or `AWS CONNECTED`).
- **Backend Simulator Service & MQTT Device Shadows (`apps/simulator`)**:
  - Shared headless engine (`packages/sim-engine`), REST + WebSocket bridge (`:4000`), interval (`1 Hz`) + event-driven telemetry publisher, and AWS IoT Core compatible `desired` / `reported` Device Shadows over MQTT (`LOCAL_IN_MEMORY_BUS` by default, or external broker via `MQTT_BROKER_URL`).

## Monorepo Structure

```text
twinforge/
├── apps/
│   ├── web/            # React + R3F + Tailwind + Recharts frontend
│   └── simulator/      # Node.js + TypeScript MQTT & WebSocket simulator
├── packages/
│   ├── shared-types/   # Shared TypeScript contracts
│   └── sim-engine/     # Shared deterministic simulation & A* engine
├── infrastructure/     # AWS CDK, IoT Core, SiteWise, TwinMaker, Lambda (Phase 5–6)
└── docs/               # Architecture & Implementation Plan
```

## Quick Start

### Option A: Local In-Browser Simulation (Fastest)
```bash
git clone https://github.com/yahoosadaf23-creator/twinforge.git
cd twinforge
npm install
npm run dev
```
Open `http://localhost:5173` (or `http://localhost:5173/login` and `http://localhost:5173/admin/login`).

### Option B: Backend Simulator + MQTT + Frontend
Run in two terminals:
```bash
# Terminal 1 — Node.js + MQTT + WebSocket simulator (port 4000)
npm run dev:sim

# Terminal 2 — React 3D frontend (port 5173)
npm run dev
```
Then open `/admin/settings` and click **Connect Backend Simulator**.

### Demo RBAC Credentials
- **Admin Portal (`/admin/login`):** `admin` / `admin123` (`ADMIN`)
- **User Portal (`/login`):** `operator` / `op123` (`OPERATOR`) or `viewer` / `view123` (`VIEWER`)

## Verification Commands

```bash
npm run typecheck
npm run test
npm run build
```

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [AWS Integration Guide (Team — Phase 5)](docs/AWS_INTEGRATION_GUIDE.md)
