# FIELDWORK — Development Roadmap

## Phase 01 — First Light (Current)

- [x] Vite + React + TypeScript + Three.js + Zustand local-first foundation
- [x] Scientific instrument UI shell with locally bundled Geist typography
- [x] Modular pipeline (`INPUT → ANALYSIS → GENERATOR → OUTPUT`)
- [x] Procedural harmonic terrain test source (zero camera permissions on boot)
- [x] Explicit-activation local webcam input with guaranteed track release
- [x] Local photograph import (file picker and viewport drag-and-drop)
- [x] GPU luminance analysis with ping-pong temporal smoothing
- [x] `001 TOPOGRAPHY` GPU ribbon generator with hardware Z-buffer hidden-line occlusion
- [x] Full live parameter set, freeze/resume, reset, fullscreen, hide UI, clean PNG capture
- [x] Measured FPS and frame-time telemetry

## Phase 02 — Spatial Imaging

- Local monocular depth estimation (ONNX Runtime Web / WebGPU-accelerated depth model with documented license, checksum, and local storage in `public/models/`)
- Depth preview & range normalization
- Temporal depth stabilization
- `002 POINT FIELD` 3D particle portrait generator
- Interactive 3D orbital camera

## Phase 03 — Time

- `003 AFTERIMAGE` long-exposure frame accumulation generator
- GPU feedback buffers, decay, motion sensitivity, and blend modes
- Frame differencing & optical flow analysis stage

## Phase 04 — Interaction

- Local MediaPipe hand and body landmark tracking in a Web Worker
- Parameter modulation bus (map any control signal to any generator parameter)
- Calibration & gesture presets (pinch-to-freeze, hand-distance density, stillness resolution)

## Phase 05 — Synthesis

- `004 CONTOUR` continuous isoline cartographic generator
- `005 DISPLACEMENT` sculptural deforming surface generator
- Composable post-processing chain (film grain, ordered dithering, bloom, scanlines, feedback)

## Phase 06 — Production

- Named preset management and JSON project serialization
- Video recording (`MediaRecorder`) and image sequence export
- High-resolution offscreen export and clean secondary display / projector output
- Desktop packaging evaluation (Tauri 2 + native Syphon / FFmpeg integration)

## Phase 07 — Installation

- Kiosk / exhibition boot mode
- Automatic camera recovery and long-duration soak testing
- Performance profiling across M1 Max, M2 Mac mini, M1 MacBook Air, and external projectors
