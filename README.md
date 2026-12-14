# FIELDWORK

**A real-time visual instrument for experimental image making.**

![FIELDWORK — 001 TOPOGRAPHY output](docs/assets/topography-still.png)

FIELDWORK transforms physical movement, live camera feeds, photographs, and procedural mathematical fields into responsive generative artwork. Designed as a finely engineered artistic instrument for filmmaking, projection installations, live visual performance, generative photography, and experimental post-production.

---

## Principles

- **Local-first** — Runs entirely on your machine with zero cloud processing.
- **Offline-capable** — All typography (`Geist Mono`, `Geist Sans`) and assets are bundled locally; zero network requests at runtime.
- **Private by design** — Camera access is requested only on explicit activation, frames remain in local GPU memory, and media tracks are released immediately when switching inputs.
- **No telemetry, accounts, or subscriptions** — User-owned tools and user-owned output.
- **Non-destructive experimentation** — Freeze a live frame and continue tuning geometry, contrast, perspective, and color in real time.

---

## Current Status — Phase 01: First Light

![FIELDWORK — Instrument Interface](docs/assets/fieldwork-ui.png)

| Module | Status | Notes |
| --- | --- | --- |
| `001 TOPOGRAPHY` | Implemented | Screen-space anti-aliased horizontal elevation ribbons with hardware Z-buffer hidden-line occlusion |
| `002 POINT FIELD` | Planned (Phase 02) | Three-dimensional spatial particle portrait + monocular depth estimation |
| `003 AFTERIMAGE` | Planned (Phase 03) | Long-exposure temporal frame accumulation and photographic decay |
| `004 CONTOUR` | Planned (Phase 05) | Continuous cartographic isolines from signal intensity or depth |
| `005 DISPLACEMENT` | Planned (Phase 05) | Continuously deforming sculptural surface mesh |

### Inputs (Phase 01)

- **Procedural (`HARMONIC TERRAIN`)** — GPU-synthesized animated mathematical relief active on launch without camera permissions.
- **Webcam** — Explicit-activation local camera capture with live indicator and immediate `MediaStreamTrack` release.
- **Local Image** — Import still photographs via file dialog or drag-and-drop directly onto the viewport.

### Elevation Signal

Phase 01 derives elevation from **2D Rec.709 luminance** (`LUMINANCE 2D`) via a GPU analysis pass with ping-pong temporal exponential moving average smoothing. True monocular depth estimation (`DEPTH ML`) will be introduced in Phase 02 as an interchangeable analysis signal.

---

## Quick Start

### Requirements

- Node.js 20+ (developed on Apple Silicon macOS with Node 24)
- A WebGL2-capable browser (Chrome, Safari, Arc, Firefox)

### Install & Run

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` in your browser.

### Build & Typecheck

```bash
npm run typecheck
npm run build
npm run preview
```

---

## Controls & Shortcuts

Keyboard shortcuts are disabled automatically while editing numeric or hex inputs. Click the canvas at any time to release input focus.

| Key | Action |
| --- | --- |
| `Space` | Freeze / resume live frame |
| `F` | Toggle fullscreen |
| `H` | Hide / restore interface (full-bleed artwork view) |
| `R` | Reset active generator to default preset |
| `S` | Capture clean full-resolution PNG (artwork only, zero UI) |
| `1`–`5` | Select generator |

Double-click any parameter slider or label in the right panel to restore that individual control to its default value.

### `001 TOPOGRAPHY` Parameters

- **Geometry**: `LINE COUNT` (`16–160`), `LINE THICKNESS` (`0.40–4.00 PX`), `DISPLACEMENT` (`0.00–1.00`), `HORIZONTAL RES` (`48–512 PTS`), `PERSPECTIVE` (`0.00–1.00`), `DEPTH OCCLUSION` (`ON / OFF`)
- **Signal**: `BRIGHTNESS` (`-0.50–0.50`), `CONTRAST` (`0.20–3.00`), `SMOOTHING` (`0.00–0.96`), `INVERT SIGNAL`, `MIRROR INPUT`, `FREEZE FRAME`
- **Appearance**: `BACKGROUND` (hex + picker), `FOREGROUND` (hex + picker)

---

## Architecture

FIELDWORK separates its WebGL2 rendering engine (`src/engine/`) from the React interface (`src/components/`, `src/app/`). The processing pipeline is modular so every stage can evolve independently:

```
┌─────────────┐     ┌──────────────────┐     ┌──────────────────┐     ┌──────────────┐
│    INPUT    │ ──▶ │     ANALYSIS     │ ──▶ │ VISUAL GENERATOR │ ──▶ │    OUTPUT    │
│             │     │                  │     │                  │     │              │
│ Procedural  │     │ Rec.709 Lum (2D) │     │ 001 TOPOGRAPHY   │     │ Live Canvas  │
│ Webcam      │     │ GPU EMA Smooth   │     │ Ribbons + Z-Skirt│     │ Clean PNG    │
│ Local Image │     │ Snapshot Freeze  │     │ (002–005 Next)   │     │ Fullscreen   │
└─────────────┘     └──────────────────┘     └──────────────────┘     └──────────────┘
```

### Technical Stack

- **Runtime & UI**: Vite, React 19, TypeScript (strict), Zustand, Vanilla CSS
- **Graphics**: Three.js (WebGL2) + custom GLSL vertex/fragment shaders
- **Typography**: Locally bundled `@fontsource/geist-mono` and `@fontsource/geist-sans`

### Project Layout

```
src/
  app/          Application shell and lifecycle orchestration
  components/   TopBar, LeftPanel, Viewport, RightPanel, StatusBar, precision controls
  engine/
    inputs/     ProceduralInput, WebcamInput, ImageInput
    analysis/   LuminanceAnalyzer (GPU ping-pong temporal EMA + snapshot freeze)
    generators/ TopographyGenerator and generator catalog registry
    output/     CaptureService (clean native-resolution PNG export)
    pipeline/   FieldworkEngine (headless-of-React render loop & telemetry)
  shaders/      GLSL shaders (procedural field, luminance analysis, ribbons & occlusion)
  presets/      Artistic defaults and parameter metadata
  stores/       Zustand UI/parameter/telemetry store
  hooks/        Keyboard shortcut controller
  styles/       Design tokens and instrument stylesheet
  types/        Core pipeline and generator contracts
docs/
  ARCHITECTURE.md
  CREATIVE_DIRECTION.md
  PERFORMANCE.md
  ROADMAP.md
  SESSION_LOG.md
```

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — Pipeline design, shader passes, and technical decisions
- [Creative Direction](docs/CREATIVE_DIRECTION.md) — Visual identity, palette, and artistic intent
- [Performance](docs/PERFORMANCE.md) — GPU budgets, draw-call complexity, and resource disposal
- [Roadmap](docs/ROADMAP.md) — Phases 01 through 07
- [Session Log](docs/SESSION_LOG.md) — Verified metrics, engineering notes, and next experiments
