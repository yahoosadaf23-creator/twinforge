# TwinForge AWS Infrastructure (`infrastructure`)

**Phase 5 (Next Phase — Mandatory Real AWS Execution, No Fake Local Bypasses):**
- `cdk/` — AWS CDK (TypeScript) stacks
- `iot-core/` — Things, X.509 policies, Device Shadow templates, IoT Rules
- `lambda/` — Colour detection, batch formation, A\* route & energy calculation, command handler, telemetry ingest, and TwinMaker data connector handlers
- `eventbridge/` — Factory event bus (`twinforge-events`) and event routing rules
- `step-functions/` — ASL state machines for sorting, batching, truck dispatch, charging, and failure recovery
- `dynamodb/` — Table schemas (`Boxes`, `Batches`, `TruckMissions`, `FactoryConfig`, `AuditLogs`)
- `sitewise/` — Industrial asset models and property definitions
- `twinmaker/` — `TwinForge` workspace, entity definitions, component types, and 3D scene templates
- `api-gateway/` — REST + WebSocket APIs with Cognito authorizers

See the step-by-step team setup & migration guide: [AWS Integration Guide](../docs/AWS_INTEGRATION_GUIDE.md).
