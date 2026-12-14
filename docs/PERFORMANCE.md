# FIELDWORK — Performance Architecture & Budgets

## Targets

- **Primary hardware**: Apple Mac Studio (M1 Max, 64 GB unified memory, macOS).
- **Frame rate target**: 60 FPS for GPU generators at 1080p+ (Retina DPR capped at 2.0×).
- **Latency**: Immediate parameter feedback without frame drops or main-thread stalls.

## Engineering Guardrails Implemented in Phase 01

1. **Zero per-frame React state updates**:
   - The render loop lives entirely inside `FieldworkEngine`.
   - FPS, frame time, and render resolution are aggregated over a 250 ms rolling window (~4 Hz) before updating Zustand.
2. **Zero GPU-to-CPU readbacks during live rendering**:
   - Procedural synthesis, aspect fitting, brightness/contrast/invert conditioning, temporal EMA smoothing, hidden-line occlusion, and ribbon expansion execute 100% on the GPU.
3. **Minimal geometry churn**:
   - `TopographyGenerator` allocates ribbon and skirt `BufferGeometry` only when `lineCount` or `sampleResolution` changes.
   - All other parameters (`amplitude`, `lineThickness`, `perspective`, `brightness`, `contrast`, `smoothing`, `invert`, `mirror`, `occlusion`, colors) update shader uniforms in O(1) without touching vertex buffers.
4. **Explicit resource lifecycle**:
   - Switching input sources immediately calls `dispose()` on the outgoing input, releasing `MediaStreamTrack`s (webcam) and `THREE.Texture` / `WebGLRenderTarget` GPU allocations.
   - `preserveDrawingBuffer` stays `false` to preserve GPU swap-chain efficiency; PNG capture executes one synchronous draw immediately before `canvas.toBlob()`.
5. **Bounded render pixel ratio**:
   - `pixelRatio` is capped at `min(window.devicePixelRatio, 2)` for crisp HiDPI rendering while avoiding unnecessary fillrate multiplication.

## Complexity Profile (001 — TOPOGRAPHY)

- Default configuration (`76` lines × `240` segments): ~36,632 vertices per mesh (~73k vertices across skirt + ribbon, 2 draw calls).
- Maximum configuration (`160` lines × `512` segments): ~164,160 vertices per mesh (~328k vertices total, 2 draw calls, 32-bit WebGL2 index buffers).
- Analysis FBO footprint: three `512 × 340` RGBA8 render targets (~2.1 MB total VRAM).
