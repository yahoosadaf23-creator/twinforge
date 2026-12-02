# TwinForge — Detailed Implementation Plan

## Phase Breakdown Overview

| Phase | Status | Scope | Key Deliverables |
| --- | --- | --- | --- |
| **Phase 1** | Complete | React App, Interactive 3D Factory & Local Simulated Data | Monorepo scaffold, `shared-types`, Vite + React + R3F warehouse scene (all 10 factory components), camera modes (Orbit, Top, Isometric, Follow Truck), simulation dock, clickable 3D object inspector, React Router shell, local deterministic simulation loop |
| **Phase 2** | Complete | Complete Box Sorting & Autonomous Truck Engine | Full `ColorDetector` (RGB noise, confidence, rescan, reject), automated loading mechanism cycle, `A*` grid pathfinding, obstacle injection & replanning, multi-box pickup/delivery, battery drain & auto-charging, manual truck mode |
| **Phase 3** | Complete | Full Admin Panel, Dual Login & Machine Controls | Separate `/login` (Operator/Viewer) & `/admin/login` (Admin) portals with `RoleGuard`, `/admin/dashboard`, `/admin/machines`, `/admin/truck`, `/admin/inventory`, `/admin/alerts`, `/admin/analytics` (Recharts), `/admin/settings` |
| **Phase 4** | Complete | Backend Simulator Service & MQTT Interface | Shared `packages/sim-engine`, `apps/simulator` headless Node.js/TypeScript engine, MQTT pub/sub bridge, Device Shadow desired/reported reconciliation, REST/WebSocket bridge for frontend |
| **UI Redesign** | Complete | Light Commercial WMS & 3D Daylight Overhaul | `#F4F7FB` / `#FFFFFF` / `#2563EB` / `#F59E0B` theme, KPI cards, collapsible `SceneControlSidebar`, light concrete & off-white warehouse, metallic conveyors, high-contrast AGV truck |
| **Phase 5** | Planned | AWS IoT Core, SiteWise & TwinMaker Integration | AWS CDK TypeScript stacks, IoT Core Things/Policies/Rules, Lambda handlers, SiteWise asset models & telemetry ingestion, TwinMaker `TwinForge` workspace, entities, relationships, S3 3D assets, `AwsAdapter` |
| **Phase 6** | Planned | Cognito Auth, DynamoDB Persistence & CloudWatch | Cognito User Pool & groups, DynamoDB tables (Boxes, Inventory, Deliveries, AuditLogs), CloudWatch dashboards/alarms, Amplify hosting config |
| **Phase 7** | Planned | Testing, Optimization & Deployment | Full Playwright E2E scenarios (all 15 validation checks), bundle code-splitting & WebGL optimization, production deployment (with user approval) |

---

## Phase 1 — Task Breakdown

### Task 1.1: Monorepo & Shared Contracts Setup
- Initialize root `package.json` with npm workspaces (`apps/*`, `packages/*`).
- Create `packages/shared-types` with strict TypeScript types:
  - `BoxColor`, `BoxStatus`, `BoxEntity`, `ColorDistribution`
  - `MachineStatus`, `ConveyorState`, `ScannerState`, `LoaderState`
  - `TruckState`, `TruckMode`, `StorageZoneState`, `ChargingStationState`, `ControlStationState`
  - `CameraPreset`, `SelectableAsset`, `SimulationMode`, `DataSourceMode`
  - `FactorySnapshot`, `SimulationCommand`, `AlertEvent`
- Scaffold directory placeholders for `apps/simulator`, `infrastructure/`, and `tests/`.

### Task 1.2: Frontend App Bootstrap (`apps/web`)
- Configure Vite + TypeScript + Tailwind CSS v3 + React 18 + React Three Fiber + Three.js + Drei + Zustand + React Router + Framer Motion + Lucide icons.
- Set up the premium industrial theme (`#070d19` deep navy, `#f97316` AWS orange, `#06b6d4` electric cyan, `#22c55e` operational green, `#eab308` warning yellow, `#ef4444` critical red).
- Configure `React Router` routes: `/factory` (default redirect from `/`), `/admin/login`, `/admin/dashboard`, `/admin/machines`, `/admin/truck`, `/admin/inventory`, `/admin/alerts`, `/admin/analytics`, `/admin/settings`.

### Task 1.3: Deterministic Local Simulation Core (Phase 1 Slice)
- Implement `SeededRng` (Mulberry32) for reproducible simulation runs.
- Implement `FactoryDataAdapter` interface and `LocalFactoryAdapter` (Phase 1 slice).
- Implement Zustand store (`useFactoryStore`) managing:
  - Simulation lifecycle (`IDLE` / `RUNNING` / `PAUSED`), `speedMultiplier` (`0.5x`, `1x`, `2x`, `4x`), elapsed sim time, and `seed`.
  - Box spawning (`generateBox`), conveyor advancement (`stepSimulation(dt)`), scanner inspection trigger (simulated RGB readout + confidence + destination assignment + rescan/reject/accept), and transfer to staging dock.
  - Machine toggles (conveyor power & speed, scanner power, loader power, truck standby/test drive toggle) and live motor temperature/telemetry calculations derived from machine activity.
  - Camera preset state (`orbit`, `top`, `isometric`, `follow-truck`) and selected 3D entity inspection state.

### Task 1.4: Interactive 3D Industrial Warehouse Scene (`apps/web/src/factory`)
- **WarehouseBuilding**: Textured/marked industrial concrete floor (`44m × 32m`), perimeter walls with high-bay windows/ribbing, overhead steel trusses, industrial high-bay lighting with realistic shadows, and clearly marked AGV travel lanes.
- **BoxGeneratorStation**: Industrial dispenser chute & status beacon at conveyor intake.
- **ConveyorSystem**: Structural steel frame, animated rotating rollers, scrolling belt slats/chevrons synced to conveyor speed, side guardrails, and motor housing.
- **ColorScannerGantry**: Overhead scanner arch with oscillating/pulsing optical laser plane, status LEDs matching the last detected colour, and side rejection chute.
- **AutomatedLoader**: Articulated robotic loading arm + pneumatic pusher & staging pallet buffer at conveyor exit.
- **AutonomousTruck**: Detailed AGV with chassis, safety bumper, dual glowing headlights (`spotLight`/`emissive`), 4 independently rotating wheels, battery charge LED bar, and cargo bed capable of displaying carried boxes.
- **StorageZones (Red, Blue, Green, Yellow)**: 4 distinct colour-coded industrial storage bays with pallet racks, floor decals, status beacons, capacity progress bars, and rendered stacked boxes as inventory grows.
- **ChargingStation**: Inductive floor pad, power cabinet, cable conduit, and animated charging glow ring.
- **ControlStation**: Elevated glass-and-steel monitoring booth overlooking the warehouse floor with glowing dashboard screens.
- **CameraRig**: `OrbitControls` (zoom, pan, rotate) + smooth transitions for **Top View**, **Isometric View**, and **Truck-Following Camera**.

### Task 1.5: Simulation Controls HUD & Live 3D Object Inspector
- **Simulation Toolbar**: Start, Pause, Resume, Reset, Generate Box, Auto-Spawn toggle, Mode indicator (`AUTO`/`MANUAL`), Speed selector, Quick Machine/Truck power toggles, and Camera preset selector.
- **Live Object Information Panel**: Opens whenever the user clicks Conveyor, Scanner, Loader, Truck, any Storage Zone, Charging Station, Control Station, or an individual Box—showing live updating metrics as the simulation runs.
- **Top Navigation Bar**: Switches cleanly between `/factory` and `/admin/*` views with clear `LOCAL MOCK MODE` badge (no fake AWS status).

### Task 1.6: Verification & Browser Testing
- TypeScript typecheck (`tsc --noEmit`), production Vite build (`npm run build`), unit smoke tests with Vitest, and live browser inspection via Chrome DevTools (verify WebGL canvas renders cleanly, zero console errors, Start/Pause/Resume/Reset work, box generation & conveyor/scanner animation work, camera presets work, and clicking 3D objects opens live inspector panels).
