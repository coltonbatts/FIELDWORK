# FIELDWORK — Performance Architecture & Measurements (`v0.2.0`)

## Targets

- **Primary hardware**: Apple Mac Studio (M1 Max, 64 GB unified memory, macOS).
- **Frame rate target**: 60 FPS for GPU generators at Retina viewport resolutions and High analysis quality.
- **Stability**: Zero unbounded GPU texture/geometry accumulation across rapid parameter edits, input switching, preset switching, quality transitions, and repeated `4096×4096` exports.

## Engineering Guardrails

1. **Full Multi-Pass Telemetry (`Shift+D`)**:
   - `renderer.info.autoReset` is disabled; `renderer.info.reset()` runs once at the start of every frame so `drawCalls` and `triangles` reflect **all passes** (procedural synthesis + snapshot copy + luminance analysis + generator passes).
   - Diagnostics explicitly label `CPU FRAME INT.` as `requestAnimationFrame` pacing rather than GPU shader execution time.
2. **Zero per-frame React state updates**: Telemetry updates Zustand at ~4 Hz (250 ms window).
3. **Frame-rate-independent smoothing**: `computeTemporalAlpha(smoothing, dt)` clamps `dt <= 50 ms` to eliminate jumps after browser tab suspension while matching 60 FPS behavior identically across 24, 30, 60, and 120 FPS.
4. **On-demand GPU resource reallocation**:
   - `TopographyGenerator` rebuilds vertex/index buffers only when `lineCount` or `sampleResolution` changes, disposing old `BufferGeometry` instances immediately.
   - `LuminanceAnalyzer` reallocates its three internal FBOs (`snapshotTarget`, `fieldA`, `fieldB`) only when `(width, height)` changes due to quality or composition aspect changes, disposing old targets immediately after preserving frozen/live continuity.
   - `CaptureService` disposes its temporary offscreen export `WebGLRenderTarget` inside `finally`.

## Analysis Quality Tiers & VRAM Footprint

All tiers preserve composition aspect ratio and automatically clamp to GPU `maxTextureSize`. Increasing analysis quality improves detail only up to the native resolution of the source media and the generator's `HORIZONTAL RES` sampling limit.

| Quality | Long Edge | Example 3:2 / 1:1 Buffer | 3× RGBA8 FBO VRAM | Recommended Use |
| --- | --- | --- | --- | --- |
| `DRAFT` | `320 px` | `320×214` / `320×320` | ~0.8–1.2 MB | Low-power hardware / lightweight preview |
| `STANDARD` (Default) | `512 px` | `512×342` / `512×512` | ~2.1–3.1 MB | Real-time webcam & live performance |
| `HIGH` | `1024 px` | `1024×682` / `1024×1024` | ~8.4–12.6 MB | Detailed portrait photography & 4K stills |
| `ULTRA` | `2048 px` | `2048×1366` / `2048×2048` | ~33.5–50.3 MB | Archival high-resolution plate exports |

## Verified Measurements (`v0.2.0`, `1440×900` @ 2× DPR)

| Scenario | Render Buffer | Analysis Buffer | Draw Calls (All Passes) | Triangles | GPU Textures / Geometries | Measured FPS / CPU Interval |
| --- | --- | --- | --- | --- | --- | --- |
| `001 SURVEY` (Procedural, `Free`, `Standard`) | `1872×1664` | `512×340` | `5` | `73,000+` | Stable | `60.0 FPS` (`16.7 ms`) |
| `004 CARBON` (Image `512×384`, `1:1`, `High`, `96` lines) | `1552×1552` | `1024×1024` | `4` | `107,524` | `4` / `3` | `60.0 FPS` (`16.69 ms`) |
| Offscreen `4096×4096` PNG Export (`1:1`, `CARBON`) | `4096×4096` offscreen | `1024×1024` (frozen read) | Offscreen pass | `107,520` | Reclaimed on exit | `2.38 MB` valid sRGB PNG |
