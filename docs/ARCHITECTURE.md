# TwinForge — System Architecture Document

## 1. Overview & Objectives

**TwinForge** is a web-based 3D Smart Factory Digital Twin simulation platform combining an interactive **React Three Fiber** 3D industrial warehouse with a modular deterministic simulation engine and an **AWS IoT TwinMaker** digital twin architecture.

The platform models an automated colour-sorting warehouse in which coloured boxes (`RED`, `BLUE`, `GREEN`, `YELLOW`) are generated, transported via an animated conveyor belt, inspected by a simulated RGB colour scanner, transferred by an automated loading mechanism, and collected by an autonomous guided truck (AGV) using A* pathfinding for delivery to colour-designated storage zones—complete with battery monitoring, obstacle rerouting, fault injection, admin analytics, and AWS cloud synchronization.

### Core Architectural Principles

1. **Visual Layer vs. AWS Automation & Digital Twin Separation**:
   - **React + Three.js (`React Three Fiber`)** is strictly the 3D visual and operator UI layer—rendering smooth 60 FPS animations, camera navigation, and KPI dashboards from live AWS state.
   - **AWS Cloud & AWS IoT Services** act as the automation, decision-making, and digital twin layer: **AWS IoT Core** (MQTT + Device Shadows), **AWS Lambda** (colour detection, batch formation, route & energy calculations), **Amazon EventBridge** + **AWS Step Functions** (event-driven workflow orchestration), **Amazon DynamoDB** (state/history/config), **AWS IoT SiteWise** (sensor time-series), and **AWS IoT TwinMaker** (3D digital twin entity/component graph).
2. **No Fake Local Bypass (Phase 5+ Mandatory Policy)**:
   - Phases 1–4 included `LocalFactoryAdapter`, `LOCAL_IN_MEMORY_BUS`, and `MOCK_USERS` strictly as temporary scaffolding during initial UI build-out.
   - Starting in **Phase 5**, all fake local demos, offline mock decision loops, and hardcoded login bypasses are **removed**. The frontend must connect exclusively through `AwsAdapter` → **Amazon API Gateway** (authenticated via **Amazon Cognito**), and all factory work must execute through real AWS Cloud & IoT services.
3. **Zero Credentials in Frontend**:
   - All privileged AWS SDK calls (`IoTDataPlaneClient`, `IoTSiteWiseClient`, `IoTTwinMakerClient`, `DynamoDBDocumentClient`, `SFNClient`, `EventBridgeClient`) reside exclusively inside `infrastructure/lambda` or backend services—never in the browser bundle.
   - Frontend authentication uses **Amazon Cognito** JWT tokens (removing all mock RBAC users in Phase 5).
4. **Deterministic, Event-Driven Telemetry**:
   - A seeded PRNG (Mulberry32) makes box generation, sensor confidence noise, and fault experiments reproducible.
   - Telemetry is published on **state transitions** and **configurable intervals** (e.g., 1 Hz – 0.5 Hz), never on every `requestAnimationFrame` tick.

---

## 2. Repository Structure

```text
twinforge/
├── apps/
│   ├── web/                        # Vite + React + TypeScript frontend (Light WMS UI + R3F)
│   │   ├── public/
│   │   │   └── models/             # GLB/GLTF 3D assets (optional / S3-mirrored)
│   │   └── src/
│   │       ├── admin/              # Admin layouts, RBAC permissions, management pages
│   │       ├── components/         # TopNavBar, KPI cards, SceneControlSidebar, RoleGuard, AuthPortalCard
│   │       ├── dashboards/         # AdminDashboardPage, Recharts AdminAnalyticsPage
│   │       ├── factory/            # R3F 3D scene, warehouse, machines, truck, cameras
│   │       ├── pages/              # FactoryPage (/factory) & UserLoginPage (/login)
│   │       ├── services/           # Adapter interface, LocalAdapter, RemoteSimulatorClient
│   │       └── store/              # Zustand central state & simulation actions
│   └── simulator/                  # Node.js + TypeScript headless simulator & MQTT bridge
│       └── src/
│           ├── mqtt/               # MqttBridge & AWS IoT Core style DeviceShadowManager
│           ├── telemetry/          # Interval (1 Hz) & event-driven TelemetryPublisher
│           └── server.ts           # HTTP REST + WebSocket (/ws) service on port 4000
├── packages/
│   ├── shared-types/               # Shared TypeScript contracts (Box, Machine, Truck, Shadows)
│   └── sim-engine/                 # Shared deterministic simulation, A* & device controllers
├── infrastructure/
│   ├── cdk/                        # AWS CDK (TypeScript) stacks (Phase 5–6)
│   ├── iot-core/                   # Thing types, policies, IoT Rules definitions
│   ├── lambda/                     # Command handler, telemetry ingest, TwinMaker connector
│   ├── sitewise/                   # Asset models & hierarchy templates
│   └── twinmaker/                  # Workspace, entities, components, scene.json
├── tests/
│   └── README.md                   # Unit/UI tests in workspace __tests__ & Phase 7 E2E plan
├── docs/
│   ├── ARCHITECTURE.md
│   └── IMPLEMENTATION_PLAN.md
└── package.json                    # Workspace scripts & shared tooling
```

---

## 3. Communication Architecture (Frontend ↔ Simulator ↔ AWS Services)

### 3.1 High-Level Data & Control Flow

```mermaid
flowchart LR
    subgraph Browser["Frontend Visual Layer (apps/web - React + Three.js)"]
        UI["Simulation Toolbar / Admin UI"]
        Store["Zustand Central Store"]
        R3F["React Three Fiber 3D Scene"]
        Adapter["AwsAdapter (No Local Bypass)"]
        UI --> Store
        Store --> R3F
        Store <--> Adapter
    end

    subgraph FactoryEdge["Factory Edge / IoT Devices (apps/simulator via X.509 TLS)"]
        Engine["Physical / Simulated Actuators\n(Conveyor, RGB Scanner, Loader, AGV)"]
        ShadowLocal["Device Shadow Sync Client"]
        Engine <--> ShadowLocal
    end

    subgraph AWS["AWS Cloud Automation & Digital Twin Layer"]
        Cognito["Amazon Cognito\n(Auth & RBAC)"]
        APIGW["Amazon API Gateway\n(REST + WebSocket)"]
        Lambda["AWS Lambda\n(Colour, Batch, Route & Energy Logic)"]
        EB["Amazon EventBridge\n(Factory Event Bus)"]
        SFN["AWS Step Functions\n(Sorting & Delivery Workflows)"]
        IoTCore["AWS IoT Core\n(MQTT Broker + Device Shadows)"]
        SiteWise["AWS IoT SiteWise\n(Industrial Sensor Time-Series)"]
        TwinMaker["AWS IoT TwinMaker\n(Workspace: TwinForge + 3D Twin)"]
        DDB["Amazon DynamoDB\n(Boxes, Batches, Trucks, Configs)"]
        S3["Amazon S3\n(GLB Models & Scene Assets)"]
        CW["Amazon CloudWatch\n(Logs, Metrics, Alarms)"]
    end

    Adapter -- "HTTPS + WebSocket (Cognito JWT)" --> APIGW
    UI -. "Auth" .-> Cognito
    APIGW --> Lambda
    Lambda <--> IoTCore
    Lambda <--> DDB
    IoTCore <-- "MQTT TLS + Shadows" --> ShadowLocal
    IoTCore -- "IoT Rule" --> Lambda
    IoTCore -- "IoT Rule" --> EB
    EB --> SFN
    SFN --> Lambda
    Lambda --> SiteWise
    SiteWise --> TwinMaker
    DDB --> TwinMaker
    S3 --> TwinMaker
    Lambda --> CW
```

### 3.2 Control Command Synchronization (Desired vs. Reported State)

1. **Operator Action**: Admin clicks "Stop Conveyor" or "Set Truck Destination = BLUE_ZONE" in `/admin/machines` or `/factory`.
2. **Local Mode**: `LocalAdapter` dispatches directly to the simulation engine command queue; machine state updates synchronously on the next tick.
3. **AWS Mode**:
   - Frontend sends `POST /api/v1/commands` with Cognito JWT to **API Gateway**.
   - **Command Lambda** validates role permissions (`ADMIN` / `OPERATOR`), records an audit entry in **DynamoDB**, and updates the target **AWS IoT Core Device Shadow** (`state.desired`).
   - `apps/simulator` subscribes to `$aws/things/<device>/shadow/update/delta` over MQTT.
   - Simulator executes the command in the engine and publishes back to `state.reported`.
   - Frontend receives updated reported state via WebSocket / polling / TwinMaker entity property read.

### 3.3 Telemetry & Digital Twin Synchronization

- **Interval Telemetry (1 Hz default)**: Conveyor speed, motor temperature, truck `(x, z)` coordinates, truck battery %, storage zone fill counts.
- **Event-Driven Telemetry (Immediate)**: Box `CREATED`, `SCANNED` (RGB + confidence), `REJECTED`, `LOADED`, `DELIVERED`, and any `FAULT_RAISED` / `ALERT_RESOLVED`.
- **Pipeline**:
  - `apps/simulator` publishes JSON payloads to `twinforge/telemetry/<assetId>` and `twinforge/events/box`.
  - **IoT Core Rule** routes telemetry to **Telemetry Ingest Lambda**.
  - Lambda writes time-series measurements to **AWS IoT SiteWise** (`BatchPutAssetPropertyValue`), updates box/inventory records in **DynamoDB**, and forwards logs to **CloudWatch**.
  - **AWS IoT TwinMaker** maps entities (`Factory`, `Conveyor`, `ColorScanner`, `AutonomousTruck`, `ZoneRed`, `ZoneBlue`, `ZoneGreen`, `ZoneYellow`) to SiteWise properties and custom DynamoDB data connectors.

---

## 4. Warehouse Spatial Coordinate Layout (3D Scene)

All 3D coordinates use meters on the `XZ` floor plane (`Y = 0` is the warehouse floor, dimensions `44m × 32m`):

| Asset | Center `(x, y, z)` | Dimensions / Notes |
| --- | --- | --- |
| Warehouse Floor | `(0, 0, 0)` | `44m × 32m` industrial concrete with painted safety lanes |
| Box Generator Station | `(-14, 0, -9)` | Feeds directly onto conveyor start (`x = -12`) |
| Conveyor Belt | `(-5, 0.9, -9)` | Length `14m` along `+X` (`x = -12` to `x = +2`, `z = -9`) |
| Colour Detection Scanner | `(-5, 0.9, -9)` | Optical gantry arch straddling conveyor midpoint; rejection chute at `(-5, 0, -12.5)` |
| Automated Loading Mechanism | `(+3.2, 0, -9)` | Robotic transfer arm + staging buffer at `(+5, 0, -9)` |
| Truck Loading Dock | `(+7.5, 0, -9)` | AGV pickup bay aligned with staging buffer |
| Charging Station | `(-14, 0, +8)` | Power pillar & floor inductive pad (`x = -14, z = +8`) |
| Factory Control Station | `(-14, 0, +1)` | Elevated operator booth with telemetry screens |
| Red Storage Zone | `(+13, 0, -9)` | Rack & floor bay (`RED` boxes) |
| Blue Storage Zone | `(+13, 0, -1)` | Rack & floor bay (`BLUE` boxes) |
| Green Storage Zone | `(+13, 0, +7)` | Rack & floor bay (`GREEN` boxes) |
| Yellow Storage Zone | `(+3, 0, +9)` | Rack & floor bay (`YELLOW` boxes) |
| Autonomous Truck (AGV) | Starts `(+7.5, 0, -9)` | Moves on designated `2m` grid aisles (`A*` navigable) |

---

## 5. Box Lifecycle & Sensor Distinction

### 5.1 State Machine

```text
CREATED ──► ON_CONVEYOR ──► SCANNED ──► WAITING_FOR_TRUCK ──► LOADED ──► IN_TRANSIT ──► DELIVERED
                               │
                               ├── (Low confidence: 0.60–0.79) ──► RESCANNING ──► SCANNED
                               ├── (Unrecognized / < 0.60) ──────► REJECTED
                               └── (Hardware/Route failure) ─────► ERROR
```

### 5.2 Simulated RGB Sensor vs. Computer Vision

- **Initial Implementation (Software Sensor Simulation)**: Each box carries ground-truth colour metadata plus surface variance. When passing under the scanner, `ColorDetector` samples noisy RGB values (`0–255`) using the seeded PRNG, computes Euclidean/cosine proximity to reference colour profiles, outputs a confidence score (`0.0–1.0`), and applies threshold logic (`>= 0.80` accept, `0.60–0.79` rescan once, `< 0.60` reject).
- **Future Computer Vision Extension**: The `IColorSensor` interface allows swapping the simulated RGB sampler for a WebRTC/ONNX/camera-frame classifier without changing downstream conveyor, truck, or TwinMaker logic.

---

## 6. Technical Risks & Dependencies

| Risk / Dependency | Impact | Mitigation |
| --- | --- | --- |
| **React + Three.js / R3F Peer Dependencies** | React 19 vs `@react-three/fiber` v8/v9 version mismatch can break builds. | Pin **React 18.3.x** with `@react-three/fiber@^8.17` and `@react-three/drei@^9.114` (or verify React 19 + R3F v9 compatibility cleanly during setup). |
| **60 FPS Rendering vs. React Re-renders** | Updating React state on every frame causes severe frame drops. | Use `useFrame` with mutable refs/Zustand transient subscriptions for 3D transforms; batch UI HUD state updates at controlled intervals (~10 Hz for HUD, 1 Hz for AWS telemetry). |
| **3D Asset Availability & Licensing** | External GLB downloads may fail offline or have incompatible scale/license. | Build clean procedural industrial 3D assemblies in R3F (modular PBR meshes with metallic/roughness materials) so the factory works 100% offline, while supporting optional GLB loading via `public/models/` or S3. |
| **A* Deadlocks / Dynamic Obstacles** | Blocked aisles could trap the truck or cause infinite recalculation. | Represent warehouse floor as a deterministic `2m` occupancy grid; trigger A* replanning on obstacle toggle and emit a `BLOCKED_PATH` alert if no path exists. |
| **AWS Cost & Credential Exposure** | Accidental cloud deployment or leaked keys in Vite bundle. | Keep `VITE_*` strictly free of IAM secrets; gate all CDK deployments behind explicit approval; use Cognito JWTs and least-privilege IAM roles only. |
| **AWS IoT App Kit / TwinMaker React Compatibility** | `@iot-app-kit/scene-composer` has legacy React/Three peer constraints. | Isolate TwinMaker data integration behind `AwsAdapter` + REST/AppKit wrapper in Phase 5 rather than coupling the core R3F scene to `@iot-app-kit`. |
