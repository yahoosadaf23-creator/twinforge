# TwinForge — Detailed Implementation Plan

> [!IMPORTANT]
> **Planning Mandate (Updated):** Starting in **Phase 5 (Next Phase)**, **no fake local demos, mock mode fallbacks, or hardcoded bypasses are allowed without AWS**. Every factory decision, workflow, telemetry stream, and authentication check must execute through real **AWS Cloud and AWS IoT services**. React + Three.js remains strictly the 3D visualization and operator UI layer.
> See the team guide: [AWS Integration Guide](AWS_INTEGRATION_GUIDE.md).

## Phase Breakdown Overview

| Phase | Status | Scope | Key Deliverables |
| --- | --- | --- | --- |
| **Phase 1** | Complete | React App, Interactive 3D Factory & Local Simulated Data | Monorepo scaffold, `shared-types`, Vite + React + R3F warehouse scene (all 10 factory components), camera modes (Orbit, Top, Isometric, Follow Truck), simulation dock, clickable 3D object inspector, React Router shell, initial local simulation loop |
| **Phase 2** | Complete | Complete Box Sorting & Autonomous Truck Engine | Full `ColorDetector` (RGB noise, confidence, rescan, reject), automated loading mechanism cycle, `A*` grid pathfinding, obstacle injection & replanning, multi-box pickup/delivery, battery drain & auto-charging, manual truck mode |
| **Phase 3** | Complete | Full Admin Panel, Dual Login & Machine Controls | Separate `/login` (Operator/Viewer) & `/admin/login` (Admin) portals with `RoleGuard`, `/admin/dashboard`, `/admin/machines`, `/admin/truck`, `/admin/inventory`, `/admin/alerts`, `/admin/analytics` (Recharts), `/admin/settings` |
| **Phase 4** | Complete | Backend Simulator Service & MQTT Interface | Shared `packages/sim-engine`, `apps/simulator` headless Node.js/TypeScript engine, MQTT pub/sub bridge, Device Shadow desired/reported reconciliation, REST/WebSocket bridge for frontend |
| **UI Redesign** | Complete | Light Commercial WMS & 3D Daylight Overhaul | `#F4F7FB` / `#FFFFFF` / `#2563EB` / `#F59E0B` theme, KPI cards, collapsible `SceneControlSidebar`, light concrete & off-white warehouse, metallic conveyors, high-contrast AGV truck |
| **Phase 5** | Complete | **Remove Fake Local Demos & Full AWS Cloud/IoT Integration** | Deployed `TwinForgeStack` to `ap-south-1` (`AWS IoT Core` mTLS + Rules, 9 `AWS Lambda` functions, `Amazon EventBridge`, `AWS Step Functions`, 7 `Amazon DynamoDB` tables, `Amazon API Gateway` REST + WebSocket, `AWS IoT TwinMaker` workspace, `AwsFactoryAdapter`); all fake local bypasses removed |
| **Phase 6** | Complete (CDN Pending Verification) | Cognito Auth, Security Hardening & CloudWatch Observability | Live **Amazon Cognito** User Pool (`ADMIN`, `OPERATOR`, `VIEWER` users & groups) + API Gateway Cognito authorizer, **AWS IoT TwinMaker** `com.twinforge.dynamodb.telemetry` component & 10 entities, **Amazon CloudWatch** dashboard & 3 alarms, **Amazon S3** web hosting bucket (CloudFront distribution gated behind `-c enableCloudFront=true` pending AWS Support account verification) |
| **Phase 7** | **Complete** | End-to-End AWS Testing, Optimization & Production Cutover | Route-level `React.lazy` code splitting + Vite manual chunks (`index.js` reduced to ~29.5 kB), WebGL GPU tuning, Playwright live-AWS E2E suite ([twinforge.aws.spec.ts](../tests/e2e/twinforge.aws.spec.ts)) passing 3/3 against live Cognito, API Gateway, IoT Core mTLS, Step Functions, and DynamoDB, and code-split `dist/` synced to S3 |

---

## Phase 5 — Mandatory First Tasks (Remove Fake Demos + Wire Real AWS)

### Task 5.0: Remove All Fake Local Demos & Hardcoded Bypasses (FIRST STEP)
- Remove `LocalFactoryAdapter` / `LOCAL_MOCK` mode from `apps/web/src/services/factoryAdapter.ts` and `useFactoryStore.ts` so the UI never simulates factory decisions offline without AWS.
- Remove `MOCK_USERS` hardcoded credentials from `apps/web/src/admin/rbac.ts`; require real **Amazon Cognito** JWT authentication (fail closed when unauthenticated).
- Remove `LOCAL_IN_MEMORY_BUS` fallback in `apps/simulator/src/mqtt/mqttBridge.ts`; require real **AWS IoT Core** TLS MQTT broker connection (`IoT Endpoint + X.509 device certs`).
- Block simulation/control actions with a clear connection banner if AWS API Gateway / IoT Core is unreachable instead of silently falling back to fake local state.

### Task 5.1: AWS Backend & Workflow Automation (`infrastructure/`)
- **AWS IoT Core**: Provision Things (`conveyor-01`, `scanner-01`, `loader-01`, `agv-titan-01`, `charging-bay-01`), IoT Policies, Device Shadows, and IoT Rules routing telemetry/events to Lambda & EventBridge.
- **AWS Lambda**: Implement functions for RGB colour classification/validation, batch grouping (`RED`/`BLUE`/`GREEN`/`YELLOW`), A\* route & energy consumption calculation, command authorization/shadow updates, and SiteWise/DynamoDB ingestion.
- **Amazon EventBridge**: Route factory events (`BoxScanned`, `BatchReady`, `LowBattery`, `ObstacleDetected`, `MachineFault`) to trigger automated workflows.
- **AWS Step Functions**: Orchestrate the end-to-end **Sorting → Batching → Truck Dispatch → Delivery / Failure Recovery** state machines.
- **Amazon DynamoDB**: Store boxes, batches, delivery missions, truck state, machine configs, and audit logs.
- **AWS IoT SiteWise & AWS IoT TwinMaker**: Stream industrial sensor metrics to SiteWise asset properties and bind TwinMaker entities (`TwinForge` workspace + S3 3D assets) to live cloud state.
- **Amazon API Gateway**: Expose REST + WebSocket APIs for the React frontend (`AwsAdapter`), with zero AWS credentials stored in the browser.

> Full step-by-step instructions for the team are documented in [AWS Integration Guide](AWS_INTEGRATION_GUIDE.md).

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
