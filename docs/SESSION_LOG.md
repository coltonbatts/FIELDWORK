# FIELDWORK — Session Log

## Session 02 — Phase 01.5: The Instrument (`v0.2.0`, 2026-12-13)

### Completed Work

- **Baseline Capture**: Captured deterministic Phase 01 baseline at `http://127.0.0.1:5173/?fixedTime=4.0` (`1440×900`, `60.0 FPS`, `1872×1664 @2.0X`) prior to modifying rendering behavior.
- **Engine Reliability Audit (2.1–2.5)**:
  - Fixed standalone `npm run typecheck` (`tsc --noEmit -p tsconfig.app.json && tsc --noEmit -p tsconfig.node.json`) and verified an intentional temporary TS error failed with exit code `2`.
  - Implemented transactional async input switching in `FieldworkEngine` using monotonic `inputRequestId` generation IDs plus mid-activation cancellation in `WebcamInput` and `ImageInput` so stale streams release tracks immediately and disposed engines cannot reactivate resources.
  - Added initial-frame warm-up on input commit so switching between Procedural, Webcam, and Image while frozen always produces a valid frozen frame.
  - Hardened `ImageInput` validation (empty file, unsupported type, decode error, zero-dimension guard, guaranteed `URL.revokeObjectURL`) and preserved the previous working input on invalid image import.
  - Replaced frame-rate-dependent smoothing with `computeTemporalAlpha(smoothing, dt)` anchored to the 60 FPS Phase 01 reference with a 50 ms tab-suspension clamp.
- **Modular Generator & Analysis Architecture**:
  - Introduced `GeneratorRegistry`, full `VisualGenerator<TParams>` contract, `SignalAnalyzer`, and `AnalysisFrame`.
  - Removed all direct dependencies on `TopographyGenerator` from `FieldworkEngine`.
  - Added Vitest fixture proof (`src/__tests__/generatorRegistry.test.ts`) demonstrating new generator registration without exposing unfinished generators in production UI.
- **Composition System & Preview Navigation**:
  - Implemented 8 canvas formats (`Free`, `1:1`, `3:2`, `4:3`, `16:9`, `2.39:1`, `9:16`, `Custom`), non-destructive GPU transforms (`Scale`, `Position X/Y`, `Rotation`, `Fit`, `Fill`, `Center`, `Reset`), and non-exported SVG composition guides (`Rule of Thirds`, `Center Crosshair`, `Safe Margins`).
  - Implemented independent viewport preview zoom (`scroll`), pan (`Space+drag` / middle-drag), and double-click fit, resolving the `Space` tap-to-freeze vs. hold-to-pan conflict cleanly.
- **Independent-Resolution PNG Export**:
  - Replaced screen-buffer capture with dedicated offscreen `WebGLRenderTarget` rendering in `CaptureService` (`Current Viewport`, `1080p`, `2160p`, `4096px long edge`, `Custom` with aspect lock & GPU limit clamping).
  - Implemented proportional stroke scaling (`exportHeight / previewCssHeight`), explicit sRGB fragment encoding (`uForceSrgb`) matching exact hex colors (`#EAE4D8` verified ±0/255), non-advancing simulation time, non-contaminating temporal reads (`freezeTemporal: true`), and collision-safe filenames (`FIELDWORK_001_TOPOGRAPHY_<PRESET>_YYYYMMDD_NNN.png`).
- **Versioned Preset System & 8 Factory Presets**:
  - Implemented `schemaVersion: 1` preset validation, clamping, JSON import/export, immutable factory presets, custom preset CRUD (`Save`, `Duplicate`, `Rename`, `Delete`), and localStorage persistence (`fieldwork.customPresets.v1`, `fieldwork.lastSession.v1`).
  - Art-directed and visually inspected all 8 factory presets (`001 SURVEY` through `008 ECLIPSE`), tuned highlight headroom on `SEISMIC`, `FAULT`, and `ECLIPSE`, archived all 8 stills in `docs/assets/presets/`, and generated `docs/assets/presets/contact-sheet.png`.
- **Darkroom Mode, Analysis Quality & Diagnostics**:
  - Added Darkroom Mode (`D` / `Esc`) with hidden UI/toasts/guides, pure black surround, and auto-hiding cursor.
  - Added Analysis Quality tiers (`Draft`, `Standard`, `High`, `Ultra`) with safe target reallocation preserving frozen frames.
  - Added Developer Diagnostics overlay (`Shift+D`) with full multi-pass `renderer.info` stats (`autoReset = false`).
- **Automated Testing & Documentation**:
  - Added 22 Vitest unit tests across 6 suites (`smoothing`, `composition`, `exportDimensions`, `presets`, `generatorRegistry`, `inputLifecycle`).
  - Bumped version to `0.2.0`, created `GENERATOR_DEVELOPMENT.md`, `PRESET_FORMAT.md`, `KEYBOARD_SHORTCUTS.md`, and updated all docs and `README.md`.

### Verified Results

- **Vitest**: `6/6` files, `22/22` tests passed (`499 ms`).
- **Typecheck & Production Build**: `npm run typecheck && npm run build` passed cleanly (0 errors, `2.29 s`).
- **Browser End-to-End Verification (`1440×900`, 0 console/page errors)**:
  - v0.2.0 default baseline matched Phase 01 baseline visually at `60.0 FPS` (`16.7 ms`, `1872×1664 @2.0X`).
  - Full Section 16 workflow passed: `test-specimen.png` import → `1:1` Square + Rule of Thirds + `Scale 1.15` → `004 CARBON` → `HIGH` analysis (`1024×1024`) + `96` lines + `0.48` displacement → Diagnostics (`60.0 FPS`, `16.69 ms`, `4` full-frame draw calls, `107,524` triangles, `4` GPU textures, `3` geometries) → Save `CARBON SQUARE STUDY` → Darkroom Mode (`D`/`Esc`) → Exported genuine `4096×4096` PNG (`2,380,343` bytes, verified `#EAE4D8` ±0/255, zero guides/UI) → Invalid image recovery preserved `TEST-SPECIMEN.PNG` → Frozen switch to `PROCEDURAL` rendered valid non-blank terrain → Reload restored `1:1`, `LINE COUNT 96`, and `CARBON SQUARE STUDY`.

### Remaining Limitations & Manual Hardware Checks

- **Physical Webcam & Camera LED Release**: Mocked `MediaStream` cancellation is verified in Vitest; real macOS camera permission prompt, live feed latency, and physical LED shutdown require manual testing on the Mac Studio.
- **OS Fullscreen & External Projectors**: Desktop `requestFullscreen()` and external projector color/HiDPI behavior should be checked locally in Safari/Chrome/Arc.
- **2D Luminance Signal**: Elevation remains Rec.709 luminance (`LUMINANCE 2D`) until Phase 02 introduces local monocular depth estimation.

### Recommended Preparation for Phase 02

1. Evaluate and benchmark `Depth Anything V2 Small` (quantized ONNX, Apache 2.0) running inside a Web Worker with `onnxruntime-web` (WebGPU execution provider on Apple Silicon with WASM SIMD fallback) and document model checksum/size/license in `public/models/README.md`.
2. Implement `DepthAnalyzer` behind the existing `SignalAnalyzer` contract (`signalType: 'depth'`) so `001 TOPOGRAPHY` gains an instant `LUMINANCE / DEPTH` toggle without modifying its shader architecture.
3. Build `002 POINT FIELD` behind `VisualGenerator<PointFieldParams>` and register it in `GeneratorRegistry`.

---

## Session 01 — Phase 01: First Light (`v0.1.0`, 2026-12-13)

- Initialized Vite + React 19 + TypeScript + Three.js + Zustand project with locally bundled Geist fonts.
- Built `FieldworkEngine`, `ProceduralInput`, `WebcamInput`, `ImageInput`, `LuminanceAnalyzer`, `TopographyGenerator`, and scientific instrument UI shell.
- Verified `60.0 FPS` at `1872×1664 @2.0X` with 0 console errors.
