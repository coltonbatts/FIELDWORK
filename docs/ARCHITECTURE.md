# FIELDWORK — Architecture

## Overview

FIELDWORK is structured as a local-first, browser-based real-time graphics instrument built with Vite, React, TypeScript, Three.js (WebGL2), GLSL shaders, and Zustand.

The core rendering engine (`src/engine/`) is strictly decoupled from the React UI layer (`src/components/`, `src/app/`). React renders the instrument shell and writes parameter values to Zustand; `FieldworkEngine` drives its own `requestAnimationFrame` loop and pushes throttled telemetry back to the store at ~4 Hz.

## Modular Processing Pipeline

```
INPUT  ──▶  ANALYSIS  ──▶  VISUAL GENERATOR  ──▶  OUTPUT
```

### 1. INPUT (`src/engine/inputs/`)

All input sources implement the `InputSource` interface (`activate`, `update`, `getTexture`, `getDimensions`, `getStatus`, `dispose`):

- **`ProceduralInput`**: Renders a GPU-evaluated harmonic terrain surface into a 512×340 `WebGLRenderTarget`. Provides an offline, camera-free test signal on startup.
- **`WebcamInput`**: Requests `navigator.mediaDevices.getUserMedia` strictly on explicit user activation. Frames stay in local GPU memory via `THREE.VideoTexture`. Calling `dispose()` immediately stops all `MediaStreamTrack`s, detaches the video element, and frees the GPU texture.
- **`ImageInput`**: Imports local photographs via file dialog or viewport drag-and-drop. Decodes into a `THREE.Texture`, immediately revokes temporary `ObjectURL`s, and disposes previous textures on replacement or exit.

Switching inputs always disposes the previous source before activating the next.

### 2. ANALYSIS (`src/engine/analysis/`)

- **`LuminanceAnalyzer`**: Consumes any input texture and outputs a normalized, aspect-fitted (`contain`), mirror-aware, brightness/contrast/invert-conditioned scalar field (`512×340`).
- Maintains a GPU snapshot buffer so **Freeze Frame** captures the exact input frame while still allowing live, non-destructive adjustment of contrast, brightness, inversion, mirror, and all downstream generator parameters.
- Performs temporal exponential moving average (EMA) smoothing via ping-pong `WebGLRenderTarget`s strictly on the GPU with zero CPU readbacks.
- Explicitly tags its output `elevationMode: 'luminance'` so luminance-driven 2D relief is clearly distinguished from Phase 02 monocular depth estimation (`elevationMode: 'depth'`).

### 3. VISUAL GENERATORS (`src/engine/generators/`)

All visual systems implement `VisualGenerator<TParams>` and are cataloged in `src/engine/generators/registry.ts`.

- **`001 — TopographyGenerator`**:
  - Renders horizontal scanlines as two coordinated GPU passes:
    1. **Occlusion Skirt Pass** (`TOPOGRAPHY_SKIRT_VERTEX` / `FRAGMENT`): Writes per-line silhouettes into the hardware Z-buffer with strict monotonic ordering `z_ribbon(i-1) < z_skirt(i) < z_ribbon(i)`, eliminating Z-fighting across all line densities and perspective angles.
    2. **Screen-Space Ribbon Pass** (`TOPOGRAPHY_RIBBON_VERTEX` / `FRAGMENT`): Computes per-vertex screen-space tangents directly in the vertex shader, expands each line to continuous physical-pixel thickness (avoiding macOS/ANGLE `gl.lineWidth(1.0)` clamping), and applies analytical SDF anti-aliasing in the fragment shader.
  - Geometry buffers are rebuilt only when `lineCount` or `sampleResolution` changes, and previous `BufferGeometry` instances are disposed immediately.

### 4. OUTPUT (`src/engine/output/`)

- **`CaptureService`**: Forces a synchronous render pass immediately before reading the WebGL drawing buffer via `canvas.toBlob('image/png')`. Because all UI chrome lives outside the `<canvas>`, exported PNGs contain only the artwork at native render resolution.

## Key Technical Decisions

1. **Three.js + Custom GLSL over raw WebGL2 boilerplate**: Preserves full shader and render-target control while preparing clean 3D camera, projection, and geometry foundations for Phase 02 (`002 POINT FIELD`) and Phase 05 (`005 DISPLACEMENT`).
2. **Screen-space triangle ribbons over `gl.LINES`**: WebGL2 on macOS clamps `gl.lineWidth` to `1.0`. Ribbons enable smooth variable thickness (`0.4–4.0 px`) with Retina-aware analytical anti-aliasing.
3. **Locally bundled fonts (`@fontsource/geist-mono`, `@fontsource/geist-sans`)**: Guarantees zero network requests at runtime and full offline operation after installation.
4. **Deferred ML dependencies**: MediaPipe and ONNX Runtime Web are intentionally excluded from Phase 01 until the core graphics engine and first generator are verified and visually tuned.
