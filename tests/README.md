# TwinForge Test Suite (`tests`)

- **Unit & Integration Tests:** Located across workspace `__tests__/` folders (`apps/simulator`, `infrastructure`, `apps/web`), run via `npm run test`.
- **Phase 7 Live AWS Playwright E2E Suite:** Located in `tests/e2e/twinforge.aws.spec.ts` using `tests/playwright.config.ts`.

## Running Live AWS E2E Tests

1. Start the AWS IoT Core Edge Client (`npm run dev:sim`) and Frontend (`npm run dev`).
2. Run Playwright with your Cognito user credentials:
   ```powershell
   $env:E2E_OPERATOR_PASS = "<OPERATOR_COGNITO_PASSWORD>"
   $env:E2E_ADMIN_PASS = "<ADMIN_COGNITO_PASSWORD>"
   npm run test:e2e
   ```
