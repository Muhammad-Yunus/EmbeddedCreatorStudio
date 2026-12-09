<div align="center">

# Embedded Creator Studio

**A browser-native visual hardware schematic IDE and deterministic ESP-IDF / PlatformIO C++ firmware studio for ESP32 (`ESP32-S3`, `ESP32-C6`, `ESP32`), modeled after Cypress/Infineon PSoC Creator.**

<p>
  <img src="https://img.shields.io/badge/React-19.0-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.x%2F7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-8.3-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Express-4.21-1E293B?style=flat-square&logo=express&logoColor=white" alt="Express 4" />
  <img src="https://img.shields.io/badge/PlatformIO-ESP--IDF_%2B_Arduino-FF7F00?style=flat-square&logo=platformio&logoColor=white" alt="PlatformIO" />
  <img src="https://img.shields.io/badge/Targets-ESP32--S3%20%7C%20ESP32--C6%20%7C%20ESP32-E7352C?style=flat-square&logo=espressif&logoColor=white" alt="ESP32 Targets" />
  <img src="https://img.shields.io/badge/Catalog-57_Hardware_Blocks-2563EB?style=flat-square" alt="57 Hardware Blocks" />
  <img src="https://img.shields.io/badge/Web_Serial_API-Supported-0F766E?style=flat-square" alt="Web Serial API" />
  <img src="https://img.shields.io/badge/License-Apache--2.0-0F172A?style=flat-square" alt="License Apache-2.0" />
</p>

</div>

---

## Screenshots

### Schematic Designer (`TopDesign.cysch`)
> Orthogonal 90° Manhattan wiring, IEEE/Visio-style analog, digital, DSP & passive blocks on a 16px engineering grid, live Pin Planner sidebar, and real-time property inspector.

![Embedded Creator Studio Schematic Designer](docs/app-schematic-designer.png)

### Interactive Pin Planner (`.cydwr`) & Generated PlatformIO Code Explorer

<table>
  <tr>
    <td width="50%">
      <strong>Pin Planner / QFN Package View (<code>.cydwr</code>)</strong><br />
      <img src="docs/app-pin-planner.png" alt="ESP32-S3 QFN-48 Pin Planner Matrix" />
    </td>
    <td width="50%">
      <strong>Generated PlatformIO C++ Workspace</strong><br />
      <img src="docs/app-code-explorer.png" alt="Generated PlatformIO C++ Firmware Workspace" />
    </td>
  </tr>
</table>

<details>
<summary><strong>Reference Hardware Templates Gallery (9 Pre-Loaded TopDesign Schematics)</strong></summary>

<br />

<table>
  <tr>
    <td width="50%">
      <strong>1. Mixed-Signal ADC + LEDC PWM + Filter</strong><br />
      <img src="docs/screenshot-mixed-signal.png" alt="Mixed-Signal ADC PWM Filter" />
    </td>
    <td width="50%">
      <strong>2. Digital Timing, UART & SPI + GDMA</strong><br />
      <img src="docs/screenshot-digital-comms.png" alt="Digital Timing UART SPI" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>3. Motor Control (MCPWM + QuadDec + Overcurrent ISR)</strong><br />
      <img src="docs/screenshot-motor-control.png" alt="Motor Control Protection" />
    </td>
    <td width="50%">
      <strong>4. ESP-DSP Audio Pipeline (I2S + GDMA + 1024-pt FFT + PID)</strong><br />
      <img src="docs/screenshot-esp-dsp.png" alt="ESP-DSP Audio FFT PID" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>5. CapSense Touch + 80 MHz RMT + ULP DeepSleep</strong><br />
      <img src="docs/screenshot-capsense-rmt.png" alt="CapSense RMT DeepSleep" />
    </td>
    <td width="50%">
      <strong>6. Off-Chip Thermistor Divider + AMux + ADC_SAR + Char LCD</strong><br />
      <img src="docs/screenshot-thermistor-lcd.png" alt="Off-Chip Thermistor AMux LCD" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <strong>7. CAN / TWAI Bus & Safety Watchdog (ESP32-S3)</strong><br />
      <img src="docs/screenshot-can-watchdog.png" alt="CAN TWAI Bus and Safety Watchdog" />
    </td>
    <td width="50%">
      <strong>8. Native 8-bit VDAC + LC Filter & Schmitt (ESP32)</strong><br />
      <img src="docs/screenshot-dac-waveform.png" alt="ESP32 Native 8-bit VDAC LC Filter Schmitt" />
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <strong>9. ESP32-C6 RISC-V Multi-Gate Sensor Matrix + I2C & UART</strong><br />
      <img src="docs/screenshot-c6-smart-node.png" alt="ESP32-C6 RISC-V Logic and Sensor Node" />
    </td>
  </tr>
</table>

</details>

---

## Key Capabilities

- **57-Block Hardware Catalog with Standard IEEE/Visio Symbols**: Covers Analog (`ADC_DelSig`, `ADC_SAR`, `DAC`, `Sample_Hold`, `Opamp`, `PGA`, `Comparator`), Digital & Timers (`PWM`, `MCPWM`, `Counter`, `QuadDec`, `Watchdog`, `Pulse_Gen`, `GDMA`, `Control_Reg`, `Status_Reg`), ESP-DSP (`FIR_Filter`, `FFT_Accel`, `PID_Ctrl`), Comms (`UART`, `SPI_Master`, `I2C_Master`, `I2S_RX`, `I2S_TX`, `CAN_TWAI`), Logic Gates (`AND`, `OR`, `XOR`, `NOT`, `NAND`, `NOR`, `XNOR`, `BUF`, `Schmitt_Trigger`, `DFF`, `SR_Latch`, `Mux`, `Demux`), and Off-Chip Passives (`Pin`, `Vcc`, `Vref`, `Vss`, `Resistor`, `Capacitor`, `Inductor`, `Diode`, `Potentiometer`, `Crystal`, `Thermistor`, `Char_LCD`).
- **Orthogonal 16px Engineering Canvas (`TopDesign.cysch`)**: Strictly 90° Manhattan wire routing with automatic L/Z bend calculation, solid T-junction dots, pan/zoom minimap, and floating symbol drawers.
- **Silicon-Aware Pin Planner (`.cydwr`) & DRC**: Interactive **ESP32-S3 (QFN-48)**, **ESP32-C6 (QFN-32)**, and **ESP32-WROOM-32 (38-Pin)** SVG packages with real-time rules checking strapping pins, Flash/PSRAM conflicts, input-only GPIOs, ADC2 Wi-Fi coexistence, and Flash/SRAM footprint estimation.
- **Deterministic ESP-IDF / PlatformIO Codegen**: Synthesizes `platformio.ini`, `CMakeLists.txt`, `include/generated/cy_pins.h`, `include/generated/cy_topdesign.h`, modular `src/generated/<instance>.{h,cpp}` drivers, and user-editable `src/main.cpp` exportable as `.zip`.
- **Real Server-Side C++ Build Pipeline & Browser Simulation**: Express build server compiles generated firmware via `g++` against ESP-IDF SDK headers (`gpp-sdk`), `pio run` (`platformio-cli`), or `idf.py build` (`espidf-cmake`), paired with a live browser simulator and native Web Serial (`navigator.serial`) telemetry/flashing.

---

## Project Structure

```text
embedded-creator-studio/
├── docs/                                # README images & schematic captures
│   ├── app-schematic-designer.png       # Live TopDesign schematic editor screenshot
│   ├── app-pin-planner.png              # Live .cydwr QFN-48 Pin Planner screenshot
│   ├── app-code-explorer.png            # Live PlatformIO C++ code explorer screenshot
│   └── screenshot-*.png                 # Reference hardware template captures (9 presets)
├── src/
│   ├── components/
│   │   ├── BottomDrawer.tsx             # Output, Terminal, Problems (DRC) & Live Telemetry
│   │   ├── CatalogSymbolPreview.tsx     # 30x22 IEEE/Visio vector thumbnail renderer
│   │   ├── ChipPackageSvg.tsx           # Interactive QFN-48 / QFN-32 / 38-Pin SVG package
│   │   ├── CodeExplorerView.tsx         # PlatformIO/ESP-IDF workspace explorer & .zip export
│   │   ├── PinPlannerView.tsx           # Full-screen .cydwr I/O pin assignment matrix
│   │   ├── RightSidebar.tsx             # Docked Chip View & Component Properties inspector
│   │   ├── SchematicBlock.tsx           # Grid-snapped PSoC SVG block & IEEE gate symbols
│   │   ├── SchematicCanvas.tsx          # 16px dotted canvas, docks, minimap & wiring UX
│   │   └── TopBar.tsx                   # Header bar (MCU switcher, views, build backend)
│   ├── data/
│   │   ├── componentCatalog.ts          # 57 hardware blocks, ports, params & ESP-IDF drivers
│   │   ├── examples.ts                  # 9 pre-loaded TopDesign reference schematics
│   │   └── mcuTargets.ts                # ESP32-S3, ESP32-C6 & ESP32 pinout & ADC matrices
│   ├── engine/
│   │   ├── codegen.ts                   # Deterministic Netlist-to-C++ PlatformIO/IDF compiler
│   │   ├── drc.ts                       # Electrical DRC rules & Flash/SRAM estimator
│   │   ├── router.ts                    # 90° orthogonal Manhattan router & T-junction finder
│   │   └── simulator.ts                 # Multi-pass signal evaluator & Web Serial driver
│   ├── types/
│   │   └── psoc.ts                      # Core TypeScript netlist, pin & build interfaces
│   ├── App.tsx                          # Studio shell, state persistence & build API client
│   ├── index.css                        # Tailwind CSS v4 theme & 16px dotted grid styles
│   └── main.tsx                         # React DOM entry point
├── server.ts                            # Express + Vite server (g++ SDK / pio / idf.py API)
├── index.html                           # HTML entry, fonts & OpenGraph metadata
├── metadata.json                        # Application manifest metadata
├── package.json                         # NPM scripts & dependencies
├── tsconfig.json                        # TypeScript compiler configuration
└── vite.config.ts                       # Vite 8 bundler & Tailwind v4 plugin setup
```

---

## Apps System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser Client (React 19 + Vite SPA)"]
        Canvas["Schematic Canvas & Pin Planner<br/>(SchematicCanvas.tsx / PinPlannerView.tsx)"]
        Router["Orthogonal 90° Router<br/>(src/engine/router.ts)"]
        DRC["Electrical DRC & Resource Estimator<br/>(src/engine/drc.ts)"]
        Codegen["Deterministic C++ Codegen<br/>(src/engine/codegen.ts)"]
        Sim["Signal Simulator & Web Serial<br/>(src/engine/simulator.ts)"]
        Explorer["Code Explorer & JSZip<br/>(CodeExplorerView.tsx)"]

        Canvas -->|Ports & Nets| Router
        Canvas -->|Active Netlist + MCU| DRC
        Canvas -->|Topology + Params| Codegen
        Canvas -->|Live Stimuli| Sim
        Codegen -->|Generated Sources| Explorer
    end

    subgraph Server["Node.js Build Server (server.ts — Port 3000)"]
        API["Express REST API<br/>GET /api/backends · POST /api/build"]
        GPP["g++ ESP-IDF SDK Compiler<br/>(gpp-sdk + size metrics)"]
        PIO["PlatformIO Core CLI<br/>(pio run)"]
        IDF["ESP-IDF CMake CLI<br/>(idf.py build)"]

        API --> GPP
        API -.->|When pio installed| PIO
        API -.->|When idf.py installed| IDF
    end

    Explorer -->|POST /api/build| API
    API -->|Diagnostics, Logs & Binary Metrics| Canvas
    Sim -->|UART Stream / Flash| HW["Physical ESP32 Board<br/>(Web Serial API)"]
```

### Architecture Layers

1. **Interactive Schematic & Pin Layer (`src/components/`)**:
   Renders all 57 hardware blocks with IEEE/Visio vector glyphs inside an infinite-feeling 16px dotted viewport (`SchematicCanvas.tsx`), synchronized in real time with the right-hand QFN IC package (`ChipPackageSvg.tsx`) and property inspector (`RightSidebar.tsx`).
2. **Orthogonal Routing & DRC Engine (`src/engine/router.ts`, `src/engine/drc.ts`)**:
   Enforces clean horizontal/vertical Manhattan routing, draws shared-net junction dots, and validates schematic wiring against silicon pin tables (`mcuTargets.ts`) before code generation.
3. **Deterministic C++ Code Synthesizer (`src/engine/codegen.ts`)**:
   Resolves off-chip `Pin` nodes to peripheral channels and generates self-contained ESP-IDF driver pairs (`ledc.h`, `mcpwm_prelude.h`, `adc_oneshot.h`, `dac_oneshot.h`, `twai.h`, `esp_dsp.h`, `esp_timer.h`, `esp_task_wdt.h`, `rmt_tx.h`, `touch_pad.h`), netlist glue inside `TopDesign_Update()`, and `.zip` PlatformIO archives.
4. **Express Build Server (`server.ts`)**:
   Serves the Vite middleware in development and `dist/` in production on port `3000`, exposes backend discovery (`GET /api/backends`), and compiles incoming C++ firmware (`POST /api/build`) with parsed file/line diagnostics.
5. **Browser Simulator & Hardware I/O (`src/engine/simulator.ts`)**:
   Evaluates combinational/sequential logic gates, analog paths, PWM duty modulation, and DSP outputs directly in-browser alongside Web Serial (`navigator.serial`) telemetry.

---

## Tech Stack

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Frontend UI** | React 19 + TypeScript | Reactive CAD studio shell, view switching & strict netlist types |
| **Styling & Motion** | Tailwind CSS v4 + Motion | Engineering paper surface, crisp hairline borders & panel transitions |
| **Vector Schematics** | Native SVG + Lucide React | 57 IEEE/Visio component glyphs, 90° orthogonal wires & QFN packages |
| **Build & Bundling** | Vite 8 (`@vitejs/plugin-react`) | Fast ESM development server and optimized production bundle |
| **Backend Server** | Express 4 + `tsx` (Node.js) | Full-stack static hosting and real C++ firmware compilation endpoints |
| **Firmware Toolchains** | `g++` + ESP-IDF Headers / PlatformIO / ESP-IDF | Server-side C++ validation, `.ini`/CMake generation & binary sizing |
| **Packaging & I/O** | JSZip + Web Serial API (`navigator.serial`) | Client-side `.zip` project export & direct USB-UART board communication |

---

## How to Build

### Prerequisites

- **Node.js** `>= 20.x` and **npm**
- **`g++`** (GCC C++ compiler on host — enables the default `gpp-sdk` build backend)
- *(Optional)* **PlatformIO Core CLI** (`pip install platformio`) or **ESP-IDF** (`idf.py`) for full `.bin` target builds

### 1. Local Development

```bash
# Install Node dependencies
npm install

# Copy environment template if needed
cp .env.example .env

# Start full-stack Express + Vite dev server on http://localhost:3000
npm run dev
```

### 2. Type-Check & Production Build

```bash
# Run TypeScript static check
npm run lint

# Build frontend assets into dist/
npm run build

# Start production server on http://0.0.0.0:3000
NODE_ENV=production npx tsx server.ts
```

### 3. Compile Exported Firmware Locally (PlatformIO)

1. Click **Export `.zip`** in the header or **Code** tab to download `<projectName>_platformio.zip`.
2. Extract and flash directly to your ESP32 board:

```bash
unzip esp32_topdesign_platformio.zip -d esp32_topdesign
cd esp32_topdesign
pio run --target upload --target monitor
```

---

## How to Deploy

Because **Embedded Creator Studio** pairs a Vite React SPA with an Express C++ build server (`server.ts` listening on port `3000`), deploy it as a Node.js container or service with `g++` installed:

### Docker (Recommended — Includes `g++` Build Backend)

```dockerfile
FROM node:22-bookworm-slim

# Install g++ & binutils (size) for server-side ESP32 C++ SDK compilation
RUN apt-get update \
    && apt-get install -y --no-install-recommends g++ binutils \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]
```

### Cloud Platforms (Google Cloud Run / Railway / Fly.io)

1. Point the platform to the `Dockerfile` above (or set **Build Command**: `npm install && npm run build` and **Start Command**: `npx tsx server.ts`).
2. Expose port **`3000`** with `NODE_ENV=production`.
3. *(Optional)* To enable `platformio-cli` or `espidf-cmake` directly in the web UI, install `platformio` or `esp-idf` in the container image; `/api/backends` auto-detects installed toolchains at runtime.

> **Web Serial API Note**: Hardware USB serial telemetry (`navigator.serial`) requires a **secure context (`HTTPS`)** in production (or `http://localhost` during local development) in Chromium-based browsers (Chrome, Edge, Brave).
