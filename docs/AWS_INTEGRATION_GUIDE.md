# TwinForge — Team AWS Cloud & IoT Integration Guide

> **Policy:** Starting in **Phase 5**, TwinForge runs **strictly on AWS Cloud and AWS IoT services**. Do **not** leave fake local demos, offline mock fallbacks, or hardcoded login bypasses enabled. React + Three.js is the visual/UI layer only; AWS owns all decisions, orchestration, persistence, and digital twin state.

---

## 1. Step 0 — Remove All Fake Local Demos & Bypasses (Do First)

Before deploying or wiring AWS endpoints, remove the Phase 1–4 local-only scaffolding so nothing can silently bypass AWS:

| Current File | Fake / Local Bypass to Remove | Replace With |
| --- | --- | --- |
| `apps/web/src/services/factoryAdapter.ts` | `LocalFactoryAdapter` and `LOCAL_MOCK` mode | `AwsAdapter` calling Amazon API Gateway (REST + WebSocket) |
| `apps/web/src/store/useFactoryStore.ts` | In-browser `stepSimulation` decision logic & `LOCAL_MOCK` default | State hydrated from AWS API Gateway WebSocket / TwinMaker + command dispatch via `AwsAdapter` |
| `apps/web/src/admin/rbac.ts` | `MOCK_USERS` hardcoded credentials (`admin123`, `op123`, `view123`) | **Amazon Cognito** Hosted UI / SDK JWT auth (`ADMIN`, `OPERATOR`, `VIEWER` groups) |
| `apps/simulator/src/mqtt/mqttBridge.ts` | `LOCAL_IN_MEMORY_BUS` fallback when `MQTT_BROKER_URL` is empty | Strict **AWS IoT Core** TLS MQTT (`mqtts://<iot-endpoint>:8883` + X.509 device certs); fail startup if missing |

---

## 2. Target AWS Service Mapping (Who Does What)

| AWS Service | Exact Responsibility in TwinForge |
| --- | --- |
| **AWS IoT Core** | Secure MQTT broker (TLS + X.509), Device Shadows (`desired` / `reported`) for Conveyor, Scanner, Loader, AGV Truck, Charging Bay, and IoT Rules routing telemetry/events to Lambda & EventBridge. |
| **AWS Lambda** | Serverless compute for: (1) RGB colour detection & confidence validation, (2) colour-based batch formation, (3) A\* route & truck energy calculation, (4) command validation & shadow updates, (5) SiteWise/DynamoDB ingestion, and (6) TwinMaker custom data connector. |
| **Amazon EventBridge** | Event bus (`twinforge-events`) receiving domain events (`BoxScanned`, `BatchReady`, `LowBattery`, `ObstacleDetected`, `MachineFault`) and triggering Step Functions / alert handlers. |
| **AWS Step Functions** | Workflow orchestrator for **Sorting → Batching → Truck Dispatch → Delivery → Failure/Recharge Recovery** with retries, timeouts, and compensation states. |
| **Amazon DynamoDB** | Low-latency operational tables: `TwinForge_Boxes`, `TwinForge_Batches`, `TwinForge_TruckMissions`, `TwinForge_FactoryConfig`, `TwinForge_AuditLogs`. |
| **AWS IoT SiteWise** | Industrial asset models (`ConveyorModel`, `ScannerModel`, `AGVModel`, `ZoneModel`) storing time-series metrics (motor temp, belt speed, battery %, throughput). |
| **AWS IoT TwinMaker** | `TwinForge` workspace linking 3D S3 assets, factory entity hierarchy, SiteWise telemetry, and DynamoDB connectors as the authoritative Digital Twin. |
| **Amazon API Gateway** | REST API (`POST /api/v1/commands`, `GET /api/v1/state`, `GET /api/v1/batches`, `GET /api/v1/alerts`) + WebSocket API pushing real-time AWS updates to React. |
| **Amazon Cognito** | Authentication & RBAC groups (`ADMIN`, `OPERATOR`, `VIEWER`) enforced at API Gateway authorizers and Lambda handlers. |

---

## 3. End-to-End Runtime Flow (AWS-Driven)

```text
1. Operator triggers command in React UI (with Cognito JWT)
   └─► Amazon API Gateway ─► Command Lambda ─► updates IoT Core Device Shadow (desired)

2. Factory Device / Edge Client (apps/simulator connected via X.509 TLS)
   ├─► Receives shadow delta from AWS IoT Core ─► executes physical/3D actuator step
   └─► Publishes sensor telemetry & scan RGB payload to IoT Core topics:
       • twinforge/telemetry/<assetId>
       • twinforge/events/box

3. AWS IoT Core Rules
   ├─► Telemetry Rule ─► Ingest Lambda ─► IoT SiteWise (time-series) + DynamoDB + WebSocket broadcast
   └─► Event Rule ─────► EventBridge (`twinforge-events`) ─► triggers AWS Step Functions

4. AWS Step Functions Workflow (Sorting & Delivery)
   ├─► State 1: ColourDetectLambda  (classify RGB, accept / rescan / reject)
   ├─► State 2: BatchBuilderLambda  (group boxes by colour into delivery batches in DynamoDB)
   ├─► State 3: RouteEnergyLambda   (compute A* path, energy cost, check battery > threshold)
   │     └─► If low battery ─► dispatch AGV shadow command to CHARGING_STATION first
   ├─► State 4: DispatchTruckLambda (update AGV Device Shadow desired mission + DynamoDB)
   └─► State 5: FailureHandler      (on timeout/jam/blocked path ─► DynamoDB alert + replan/abort)

5. React + Three.js Frontend
   └─► Receives state diffs via API Gateway WebSocket & TwinMaker/REST ─► animates 3D scene
```

---

## 4. Team Execution Order (Phase 5 Build Steps)

### Step A — Infrastructure Foundation (`infrastructure/cdk`)
1. Initialize an AWS CDK v2 TypeScript app in `infrastructure/cdk`.
2. Create **DynamoDB** tables (`Boxes`, `Batches`, `TruckMissions`, `FactoryConfig`, `AuditLogs`) with GSIs for `status` and `color`.
3. Create **Amazon Cognito** User Pool + App Client + Groups (`ADMIN`, `OPERATOR`, `VIEWER`).
4. Create **Amazon S3** bucket for TwinMaker 3D models/scene assets and **CloudWatch** log groups.

### Step B — IoT Core & Edge Connection (`infrastructure/iot-core` + `apps/simulator`)
1. Provision IoT Things (`conveyor-01`, `scanner-01`, `loader-01`, `agv-titan-01`, `charging-bay-01`) and least-privilege IoT Policies.
2. Generate/attach X.509 device certificates (stored securely on the edge/simulator host, **never** committed to git).
3. Update `apps/simulator` to connect strictly over TLS (`mqtts://<endpoint>:8883`) using `AWS_IOT_ENDPOINT`, `AWS_IOT_CERT_PATH`, `AWS_IOT_KEY_PATH`, `AWS_IOT_CA_PATH`. Remove `LOCAL_IN_MEMORY_BUS`.

### Step C — Lambdas, EventBridge & Step Functions (`infrastructure/lambda`, `eventbridge`, `step-functions`)
1. Implement Lambda handlers sharing domain types from `packages/shared-types`:
   - `color-detect`: RGB validation + confidence scoring (`>= 0.80` accept, `0.60–0.79` rescan, `< 0.60` reject).
   - `batch-manager`: Groups `SCANNED` boxes by colour into batches (`TwinForge_Batches`).
   - `route-energy`: Runs A\* grid pathfinding and estimates battery draw; blocks dispatch if battery is below safe margin.
   - `command-handler`: Verifies Cognito group role (`ADMIN`/`OPERATOR`), writes `AuditLogs`, updates IoT Core Device Shadow `desired` state.
   - `telemetry-ingest`: Writes metrics to **IoT SiteWise** (`BatchPutAssetPropertyValue`), updates DynamoDB snapshots, and pushes frames to **API Gateway WebSocket** connections.
2. Define the custom **EventBridge** bus and rules routing `BoxScanned`, `BatchReady`, `ObstacleDetected`, `LowBattery`, and `MachineFault`.
3. Define the **AWS Step Functions** ASL state machine tying the sorting, batching, dispatch, charging, and fault-recovery steps together.

### Step D — IoT SiteWise & IoT TwinMaker (`infrastructure/sitewise`, `infrastructure/twinmaker`)
1. Create **IoT SiteWise** asset models and hierarchy (`Factory → Conveyor / Scanner / Loader / AGV / Zones`).
2. Create **IoT TwinMaker** workspace `TwinForge`, register entity/component types, link SiteWise properties + Lambda DynamoDB data connector, and upload the warehouse scene/assets to S3.

### Step E — API Gateway & Frontend `AwsAdapter` (`apps/web`)
1. Deploy **API Gateway** REST + WebSocket stages protected by a **Cognito Authorizer**.
2. Configure `apps/web/.env` with **public** endpoints only (never IAM secret keys):
   ```env
   VITE_API_BASE_URL=https://<rest-id>.execute-api.<region>.amazonaws.com/prod
   VITE_WS_URL=wss://<ws-id>.execute-api.<region>.amazonaws.com/prod
   VITE_COGNITO_REGION=<region>
   VITE_COGNITO_USER_POOL_ID=<pool-id>
   VITE_COGNITO_CLIENT_ID=<client-id>
   VITE_TWINMAKER_WORKSPACE_ID=TwinForge
   ```
3. Implement `AwsAdapter` in `apps/web/src/services/factoryAdapter.ts`, delete `LocalFactoryAdapter` and `MOCK_USERS`, and wire `RoleGuard` to Cognito JWT claims.

---

## 5. Verification Checklist (No Fake Bypasses Allowed)

Before marking Phase 5 complete, verify every item against live AWS:
- [ ] Unauthenticated request to `/factory` or `/admin/*` redirects to Cognito login (no `MOCK_USERS` accepted).
- [ ] Disconnecting AWS API Gateway / IoT Core shows an explicit `AWS DISCONNECTED` error state (no fallback to local simulation).
- [ ] Spawning a box triggers **IoT Core → Lambda → EventBridge → Step Functions → DynamoDB** and updates the 3D scene via WebSocket.
- [ ] Colour detection, batch creation, A\* route selection, and truck battery recharge decisions are visible in **Step Functions** execution history and **CloudWatch** logs.
- [ ] Sensor telemetry (conveyor speed, motor temp, battery %, throughput) appears in **AWS IoT SiteWise** and **AWS IoT TwinMaker**.
- [ ] `npm run typecheck`, `npm run test`, and `npm run build` pass with zero AWS IAM secrets in the built `apps/web/dist` bundle.
