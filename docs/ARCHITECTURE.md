# FIELDWORK — Architecture (`v0.2.0`)

## Overview

FIELDWORK is a local-first, browser-based real-time graphics instrument built with Vite, React 19, TypeScript (strict), Three.js (WebGL2), GLSL shaders, and Zustand.

The core rendering engine (`src/engine/`) is strictly decoupled from both React (`src/components/`, `src/app/`) and concrete visual generator implementations (`GeneratorRegistry`). React renders the instrument shell and writes state to Zustand; `FieldworkEngine` drives its own `requestAnimationFrame` loop and emits throttled multi-pass telemetry at ~4 Hz.

## Modular Processing Pipeline

```
INPUT  ──▶  SIGNAL ANALYZER  ──▶  VISUAL GENERATOR (REGISTRY)  ──▶  OFFSCREEN / LIVE OUTPUT
```

### 1. INPUT (`src/engine/inputs/`)

All input sources implement `InputSource` (`sourceId`, `activate`, `update`, `getTexture`, `getDimensions`, `getStatus`, `dispose`):

- **`ProceduralInput`**: Renders a GPU harmonic terrain surface into a `512×340` `WebGLRenderTarget`. Supports optional deterministic `?fixedTime=<seconds>` query parameter for reproducible visual regression and preset captures.
- **`WebcamInput`**: Requests `getUserMedia` strictly on explicit user activation. Guards against disposal/superseding while `getUserMedia`, metadata load, or `video.play()` are awaiting so stale `MediaStreamTrack`s are stopped immediately.
- **`ImageInput`**: Validates file size, MIME/extension, and decoded `naturalWidth`/`naturalHeight`; revokes temporary `ObjectURL`s in `finally`; disposes prior textures only after the replacement succeeds.

**Transactional Lifecycle (`FieldworkEngine.ts`)**:
- Monotonic `inputRequestId` generation IDs ensure the latest valid request always wins.
- Candidate inputs activate before committing; stale activations are immediately disposed.
- Failed activations or invalid image imports preserve the previous working input (or fall back to `ProceduralInput` if none is active).
- Committing any input warms up one initial frame (`update(renderer, 0, elapsed)`) and resets temporal history so switching inputs while frozen always produces a valid frame.

### 2. SIGNAL ANALYZER (`src/engine/analysis/`)

All analyzers implement `SignalAnalyzer` and return an `AnalysisFrame` carrying `texture`, `width`, `height`, `aspect`, `signalType`, `normalizationRange`, `timestamp`, `sourceId`, and `quality`.

- **`LuminanceAnalyzer` (`luminance-2d`)**:
  - Applies non-destructive GPU composition transforms (`contain`/`cover`, scale, normalized X/Y offset, aspect-corrected rotation).
  - Applies Rec.709 luminance, brightness, contrast, inversion, and horizontal mirror.
  - Uses frame-rate-independent dt-based exponential smoothing (`computeTemporalAlpha`, anchored to the 60 FPS reference with 50 ms tab-suspension clamping).
  - Supports dynamic `AnalysisQuality` (`draft`, `standard`, `high`, `ultra`) with GPU target reallocation only when dimensions change, preserving frozen snapshots across quality transitions.
  - Supports `freezeTemporal: true` for offscreen export reads without advancing simulation state or contaminating temporal history.

### 3. VISUAL GENERATORS (`src/engine/generators/`)

- **`GeneratorRegistry`**: Registers and instantiates `VisualGenerator<TParams>` factories by ID. `FieldworkEngine` has zero direct dependency on `TopographyGenerator`.
- **`001 — TopographyGenerator`**:
  - Implements `VisualGenerator<TopographyGeneratorParams>` with typed `parameterSpecs`, `serializeParams`, `deserializeParams` clamping, `reset`, and `dispose`.
  - Renders via two GPU passes: optional hardware Z-buffer hidden-line occlusion skirts (`z_ribbon(i-1) < z_skirt(i) < z_ribbon(i)`) + screen-space anti-aliased ribbons (`0.4–4.0 px`).
  - Preserves exact Phase 01 plate proportions (`2.04 × 1.36`) in `Free` format and adapts area-preserved plate aspect to fixed composition formats (`1:1`, `3:2`, `4:3`, `16:9`, `2.39:1`, `9:16`, `custom`).
  - Handles explicit linear→sRGB encoding when rendering to offscreen `WebGLRenderTarget`s (`uForceSrgb`) so exported PNGs match viewport colors bit-for-bit.

### 4. COMPOSITION & VIEWPORT NAVIGATION (`src/utils/composition.ts`, `src/components/Viewport.tsx`)

- Artwork composition (canvas aspect ratio + non-destructive framing transforms) is strictly separated from viewport preview navigation (`zoom`, `panX`, `panY`).
- Optional composition guides (`thirds`, `crosshair`, `safeMargins`) render in an SVG overlay outside `<canvas>` and are suppressed in Darkroom Mode and PNG exports.

### 5. INDEPENDENT-RESOLUTION OUTPUT (`src/engine/output/CaptureService.ts`)

- Allocates a temporary offscreen `WebGLRenderTarget` at target resolution (`viewport`, `1080p`, `2160p`, `4096px long edge`, or `custom`), clamped safely against `MAX_TEXTURE_SIZE` and `MAX_RENDERBUFFER_SIZE`.
- Scales stroke thickness proportionally (`exportHeight / previewCssHeight`), flips WebGL pixels into a 2D canvas for PNG encoding, immediately disposes the temporary target, restores live viewport state, and writes collision-safe filenames (`FIELDWORK_001_TOPOGRAPHY_<PRESET>_YYYYMMDD_NNN.png`).

### 6. PRESETS (`src/presets/`)

- Immutable `FACTORY_PRESETS` (`001 SURVEY` – `008 ECLIPSE`) plus versioned (`schemaVersion: 1`) custom presets persisted in local storage (`fieldwork.customPresets.v1`, `fieldwork.lastSession.v1`) with JSON import/export and strict validation/clamping.
