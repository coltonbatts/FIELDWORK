# FIELDWORK

**A real-time visual instrument for experimental image making.**

![FIELDWORK — 001 TOPOGRAPHY output](docs/assets/topography-still.png)

FIELDWORK transforms physical movement, live camera feeds, photographs, and procedural mathematical fields into responsive generative artwork. Engineered as a local-first creative instrument for filmmaking, projection installations, live visual performance, generative photography, and experimental post-production.

---

## Principles

- **Local-first** — Runs entirely on your machine with zero cloud processing.
- **Offline-capable** — All typography (`Geist Mono`, `Geist Sans`) and assets are bundled locally; zero runtime network requests.
- **Private by design** — Camera access is requested only on explicit activation, frames remain in local GPU memory, and media tracks are released immediately when switching inputs or cancelling activation.
- **No telemetry, accounts, or subscriptions** — User-owned tools, presets, and artwork.
- **Non-destructive experimentation** — Freeze a live frame, re-compose aspect ratios, switch presets, and export up to `4096×4096`+ PNG stills without altering source media.

---

## Current Status — Phase 01.5: The Instrument (`v0.2.0`)

![FIELDWORK — Instrument Interface](docs/assets/fieldwork-ui.png)

| Module | Status | Notes |
| --- | --- | --- |
| `001 TOPOGRAPHY` | Implemented (`v0.2.0`) | Screen-space anti-aliased ribbons, hardware Z-buffer hidden-line occlusion, 8 factory presets |
| `002 POINT FIELD` | Planned (Phase 02) | Three-dimensional spatial particle portrait + monocular depth estimation |
| `003 AFTERIMAGE` | Planned (Phase 03) | Long-exposure temporal frame accumulation and photographic decay |
| `004 CONTOUR` | Planned (Phase 05) | Continuous cartographic isolines from signal intensity or depth |
| `005 DISPLACEMENT` | Planned (Phase 05) | Continuously deforming sculptural surface mesh |

### Key Capabilities (`v0.2.0`)

- **Inputs**: GPU `Procedural` harmonic terrain (active on boot without camera permission), explicit-activation `Webcam` with transactional cancellation & track release, and local `Image` import (dialog or drag-and-drop) with invalid-file recovery.
- **Composition System**: 8 canvas formats (`Free`, `1:1`, `3:2`, `4:3`, `16:9`, `2.39:1`, `9:16`, `Custom`), non-destructive framing (`Scale`, `Position X/Y`, `Rotation`, `Fit`, `Fill`, `Center`, `Reset`), non-exported SVG guides (`Rule of Thirds`, `Crosshair`, `Safe Margins`), and independent preview zoom/pan.
- **Independent-Resolution PNG Export**: Direct offscreen WebGL rendering (`Viewport`, `1080p`, `2160p`, `4096px long edge`, or `Custom`) with proportional line weight, bit-exact sRGB color fidelity, paused simulation/temporal buffers, and collision-safe naming (`FIELDWORK_001_TOPOGRAPHY_SURVEY_YYYYMMDD_001.png`).
- **Versioned Preset System**: 8 immutable factory presets (`001 SURVEY` – `008 ECLIPSE`), local custom preset management (`Save`, `Duplicate`, `Rename`, `Delete`), JSON import/export (`schemaVersion: 1`), and automatic session restoration.
- **Darkroom Mode (`D` / `Esc`)**: Pure black surround, zero UI, zero guides or toasts, auto-hiding cursor for gallery viewing.
- **Analysis Quality & Diagnostics**: Configurable GPU analysis resolution (`Draft`, `Standard`, `High`, `Ultra`), frame-rate-independent temporal smoothing, and discreet multi-pass diagnostics overlay (`Shift+D`).

---

## Factory Presets (`001 TOPOGRAPHY`)

![FIELDWORK Factory Preset Contact Sheet](docs/assets/presets/contact-sheet.png)

Cycle presets at any time with `[` and `]`, or manage custom presets in the `PRESETS` inspector tab.

---

## Quick Start

### Requirements

- Node.js 20+ (developed on Apple Silicon macOS with Node 24)
- WebGL2-capable browser (Chrome, Safari, Arc, Firefox)

### Install & Run

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

### Typecheck, Test & Build

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

---

## Controls & Shortcuts

| Key | Action |
| --- | --- |
| `Space` (tap) | Freeze / resume live frame |
| `Space` (hold) + `Drag` | Pan viewport preview (does not affect export) |
| `Scroll Wheel` | Zoom viewport preview (`35%`–`400%`) |
| `Double-Click Viewport` | Reset preview zoom & pan |
| `D` / `Escape` | Enter / exit Darkroom Mode |
| `H` | Hide / restore interface panels |
| `F` | Toggle fullscreen |
| `S` | Quick PNG export at active resolution preset |
| `[` / `]` | Previous / next preset |
| `R` | Reset to `001 SURVEY` factory defaults |
| `Shift + D` | Toggle Developer Diagnostics overlay |

See [Keyboard Shortcuts](docs/KEYBOARD_SHORTCUTS.md) for the complete reference.

---

## Architecture

FIELDWORK separates its WebGL2 engine (`src/engine/`) from React (`src/components/`, `src/app/`) and decouples concrete generators behind `GeneratorRegistry` and `SignalAnalyzer`:

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────────────┐     ┌──────────────────┐
│    INPUT    │ ──▶ │ SIGNAL ANALYZER  │ ──▶ │ VISUAL GENERATOR (REG.) │ ──▶ │      OUTPUT      │
│             │     │                  │     │                         │     │                  │
│ Procedural  │     │ Rec.709 Lum (2D) │     │ 001 TOPOGRAPHY          │     │ Live Canvas      │
│ Webcam      │     │ GPU Composition  │     │ Ribbons + Z-Skirt       │     │ Offscreen PNG    │
│ Local Image │     │ dt EMA Smooth    │     │ (002–005 Next)          │     │ Darkroom / Full  │
└─────────────┘     └──────────────────┘     └─────────────────────────┘     └──────────────────┘
```

### Documentation

- [Architecture](docs/ARCHITECTURE.md) — Pipeline contracts, transactional inputs, offscreen export, and shaders
- [Generator Development](docs/GENERATOR_DEVELOPMENT.md) — Adding a new `VisualGenerator` or `SignalAnalyzer`
- [Preset Format](docs/PRESET_FORMAT.md) — `schemaVersion: 1` JSON schema, validation, and storage
- [Keyboard Shortcuts](docs/KEYBOARD_SHORTCUTS.md) — Full shortcut and viewport navigation guide
- [Creative Direction](docs/CREATIVE_DIRECTION.md) — Visual identity, Darkroom mode, and factory preset notes
- [Performance](docs/PERFORMANCE.md) — Analysis quality tiers, multi-pass diagnostics, and verified measurements
- [Roadmap](docs/ROADMAP.md) — Phases 01 through 07
- [Session Log](docs/SESSION_LOG.md) — Verified metrics, test results, and Phase 02 preparation
