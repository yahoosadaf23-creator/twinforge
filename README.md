# TwinForge — 3D Smart Factory & AWS IoT TwinMaker Digital Twin

TwinForge is a web-based 3D Smart Factory Simulation built with **React Three Fiber**, **Three.js**, **TypeScript**, **Zustand**, and an **AWS IoT TwinMaker** digital twin architecture.

## Current Status: Phase 1 (Interactive 3D Factory & Local Simulation)

- **3D Warehouse Environment**: Factory building, floor & safety lanes, box generator, animated conveyor belt, RGB colour scanner gantry, automated loading mechanism, autonomous truck with rotating wheels & headlights, 4 colour storage zones (Red, Blue, Green, Yellow), charging station, and control station.
- **Interactive Controls**: Start, Pause, Resume, Reset, simulation speed (`0.5x`–`4x`), box spawning, machine toggles, camera presets (`Orbit`, `Top`, `Isometric`, `Follow Truck`), and clickable 3D object inspector panels.
- **Data Mode**: Runs in **Local Mock Mode** (`LOCAL SIMULATION`) via `LocalFactoryAdapter` — no AWS credentials required.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
