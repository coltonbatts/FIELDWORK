# FIELDWORK — Development Roadmap

## Phase 01 — First Light (`v0.1.0` — Complete)

- [x] Vite + React + TypeScript + Three.js + Zustand local-first foundation
- [x] Scientific instrument UI shell with locally bundled Geist typography
- [x] Procedural harmonic terrain, explicit webcam input, and local image import
- [x] GPU luminance analysis with ping-pong temporal smoothing
- [x] `001 TOPOGRAPHY` GPU ribbon generator with hardware Z-buffer hidden-line occlusion
- [x] Freeze/resume, fullscreen, hide UI, reset, PNG capture, measured FPS

## Phase 01.5 — The Instrument (`v0.2.0` — Complete)

- [x] Reliability audit fixes (transactional async input lifecycle, frozen input warm-up, invalid image recovery, dt-independent smoothing, real standalone `typecheck`)
- [x] Decoupled `GeneratorRegistry`, `VisualGenerator<TParams>`, and `SignalAnalyzer` contracts
- [x] Dedicated Composition System (8 canvas formats, non-destructive transforms, guides, separate preview zoom/pan with `Space` conflict resolution)
- [x] Independent-resolution offscreen PNG export (up to `4096×4096`+ with proportional line weight, bit-exact sRGB, collision-safe filenames)
- [x] Versioned (`schemaVersion: 1`) local Preset System (JSON import/export, localStorage persistence, immutable factory presets)
- [x] Eight art-directed Factory Presets (`001 SURVEY` – `008 ECLIPSE`) with preset cycling (`[` / `]`) and contact sheet
- [x] Darkroom Mode (`D` / `Esc`), Analysis Quality tiers (`Draft` / `Standard` / `High` / `Ultra`), Developer Diagnostics (`Shift+D`)
- [x] Vitest automated test suite (22 tests) and developer/preset/shortcut documentation

## Phase 02 — Spatial Imaging (Next)

- Local monocular depth estimation (`SignalAnalyzer` implementation in a Web Worker using ONNX Runtime Web / WebGPU with documented local model storage in `public/models/`)
- Live `LUMINANCE (2D)` / `DEPTH (ML)` signal switcher in `001 TOPOGRAPHY`
- Depth preview, range normalization, and temporal depth stabilization
- `002 POINT FIELD` 3D particle portrait generator registered in `GeneratorRegistry`
- Interactive 3D orbital camera

## Phase 03 — Time

- `003 AFTERIMAGE` long-exposure frame accumulation generator
- GPU feedback buffers, decay, motion sensitivity, and blend modes
- Frame differencing & optical flow `SignalAnalyzer`

## Phase 04 — Interaction

- Local MediaPipe hand and body landmark tracking in a Web Worker
- Modulation bus mapping physical signals to any `ParameterSpec`

## Phase 05 — Synthesis

- `004 CONTOUR` continuous isoline cartographic generator
- `005 DISPLACEMENT` sculptural deforming surface generator
- Composable post-processing chain (film grain, ordered dithering, bloom, scanlines, feedback)

## Phase 06 — Production

- Video recording (`MediaRecorder`) and image sequence export
- Clean secondary display / projector output
- Desktop packaging evaluation (Tauri 2 + native Syphon / FFmpeg)

## Phase 07 — Installation

- Kiosk / exhibition boot mode
- Automatic camera recovery and long-duration soak testing
