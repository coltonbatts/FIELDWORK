# FIELDWORK — Session Log

## Session 01 — Phase 01: First Light (2026-12-13)

### Completed Work

- Initialized local-first Vite + React 19 + TypeScript (strict) + Three.js (WebGL2) + Zustand project in `/Users/coltonbatts/Desktop/FIELDWORK`.
- Bundled `Geist Mono` and `Geist Sans` locally via `@fontsource` (zero external font or network requests at runtime).
- Implemented the modular graphics pipeline (`src/engine/`), decoupled from React:
  - **Inputs**:
    - `ProceduralInput`: GPU-evaluated animated harmonic terrain surface (`512×340` FBO) used as the default offline test source.
    - `WebcamInput`: Explicit-activation local webcam source (`getUserMedia` never called on boot) with full `MediaStreamTrack.stop()`, video detachment, and GPU texture disposal on switch or exit.
    - `ImageInput`: Local photograph loader supporting both file dialog and viewport drag-and-drop, with immediate `ObjectURL` revocation and prior-texture disposal.
  - **Analysis**:
    - `LuminanceAnalyzer`: GPU Rec.709 luminance extraction, aspect-preserving `contain` framing, mirror, brightness/contrast/invert conditioning, GPU snapshot freezing (allowing live non-destructive parameter edits on a frozen frame), and ping-pong temporal EMA smoothing with zero CPU readbacks.
    - Explicitly labeled as `ELEVATION: LUMINANCE (2D)` to distinguish simulated intensity relief from future Phase 02 monocular depth estimation.
  - **Generator**:
    - `001 — TOPOGRAPHY` (`TopographyGenerator`): Screen-space anti-aliased variable-thickness triangle ribbons (`0.4–4.0 px`) paired with an optional hardware Z-buffer hidden-line occlusion skirt pass (`z_ribbon(i-1) < z_skirt(i) < z_ribbon(i)`), adaptive 3D perspective camera framing, and sRGB color-space output (`#include <colorspace_fragment>`).
    - Exposed all required parameters: Line Count, Line Thickness, Displacement Amplitude, Horizontal Sampling Resolution, Perspective, Depth Occlusion, Brightness, Contrast, Smoothing, Invert Signal, Mirror Input, Freeze Frame, Background Color, and Foreground Color.
  - **Output**:
    - `CaptureService`: Full-resolution clean PNG export (`fieldwork-001-topography-YYYYMMDD-HHMMSS.png`) directly from the WebGL canvas with zero UI chrome.
- Built the scientific-instrument UI shell (`#0B0B0B` / `#111111` / `#292929` / `#E8E8E8` / `#888888` / `#FF5C2A`, square corners, tabular numeric inputs, double-click default restore, honest disabled roadmap indicators for `002`–`005`).
- Implemented keyboard shortcuts (`Space`, `F`, `H`, `R`, `S`, `1–5`) with input-focus protection and canvas pointer-down blur.
- Authored project documentation: `ARCHITECTURE.md`, `ROADMAP.md`, `CREATIVE_DIRECTION.md`, `PERFORMANCE.md`, and `SESSION_LOG.md`.

### Technical Decisions

- **Ribbons + Hardware Depth Skirts over `gl.LINES`**: WebGL2 on macOS clamps `gl.lineWidth` to `1.0` px; screen-space ribbons deliver continuous sub-pixel thickness with analytical SDF anti-aliasing while hardware Z-buffer skirts give artifact-free hidden-line occlusion at 2 draw calls.
- **Deferred ML Dependencies**: Excluded MediaPipe and ONNX Runtime Web from Phase 01 per roadmap so the core rendering engine and first visual generator remain lean, fast, and deterministic.
- **No `preserveDrawingBuffer`**: Kept `preserveDrawingBuffer: false` for optimal GPU swap-chain performance; `capturePng()` forces one synchronous render immediately before `canvas.toBlob()`.

### Verified Performance & QA

- **Typecheck & Production Build**: `npm run typecheck && npm run build` succeeded cleanly (0 TypeScript errors, 0 warnings, 3.20s build).
- **Live Browser Verification (`http://127.0.0.1:5173/`, `1440×900`)**:
  - Measured `60.0 FPS` (`16.7 ms` frame time) at `1872×1664 @2.0X` Retina render resolution.
  - Confirmed 0 console errors and 0 uncaught page errors across all interactions.
  - Confirmed startup defaults to `PROCEDURAL` without requesting camera permissions.
  - Verified live geometry/signal/appearance parameter updates, sRGB color matching on light archival palettes (`#EAE6DC` / `#111111`), numeric field editing, `Space` freeze/resume, `H` hide/restore UI, `R` reset defaults, local image import (`512×384` specimen PNG), clean PNG export, and switching back to `PROCEDURAL`.

### Current Limitations & Manual Hardware Verification Needed

- **Physical Webcam Verification**: Headless/automated browser inspection verified that webcam permission is not requested at startup, and the webcam activation/error/release code paths are implemented, but live physical webcam streaming, macOS camera permission prompt, and camera LED shutdown on `RELEASE CAMERA` / input switch require manual verification on your Mac Studio.
- **OS Fullscreen Verification**: Fullscreen (`F` / `FULLSCREEN`) uses the standard Fullscreen API (`document.documentElement.requestFullscreen()`) and should be verified directly in desktop Safari/Chrome/Arc on your Mac Studio display or external projector.
- **Luminance vs. True Depth**: `001 TOPOGRAPHY` currently uses 2D Rec.709 luminance to drive elevation; true monocular depth estimation is scheduled for Phase 02.

### Recommended Next Steps

1. Manually test live webcam capture, `MIRROR INPUT`, `FREEZE`, and PNG export on the Mac Studio.
2. Begin **Phase 02 — Spatial Imaging**: integrate a locally stored, permissively licensed monocular depth model (e.g. Depth Anything V2 Small ONNX quantized via ONNX Runtime Web with WebGPU/WASM fallback in a Web Worker) so `001 TOPOGRAPHY` can toggle between `LUMINANCE (2D)` and `DEPTH (ML)`, and build `002 — POINT FIELD` with an interactive 3D orbital camera.
