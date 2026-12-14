# FIELDWORK — Generator & Analysis Development Guide

This guide explains how to add a new **Visual Generator** or **Signal Analyzer** to FIELDWORK without modifying the core rendering loop (`FieldworkEngine`).

---

## 1. Adding a New Visual Generator

Every visual generator implements `VisualGenerator<TParams>` defined in `src/types/index.ts`.

### Contract Overview

```ts
export interface VisualGenerator<TParams extends object> {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description: string;
  readonly supportedSignals: readonly AnalysisSignalType[];
  readonly defaults: Readonly<TParams>;
  readonly parameterSpecs: readonly ParameterSpec<Extract<keyof TParams, string>>[];

  init(context: GeneratorInitContext): void;
  setParams(params: TParams): void;
  getParams(): TParams;
  render(frame: GeneratorRenderFrame): void;
  resize(width: number, height: number, pixelRatio: number): void;
  reset(): void;
  serializeParams(): Record<string, unknown>;
  deserializeParams(raw: Record<string, unknown>): TParams;
  dispose(): void;
}
```

### Step-by-Step Integration

1. **Create the generator class** in `src/engine/generators/<Name>Generator.ts`:
   - Consume `frame.analysis.texture` (never read camera DOM nodes or React state directly).
   - Render into `frame.target` (`null` for live viewport, `THREE.WebGLRenderTarget` for offscreen independent-resolution PNG export).
   - Handle sRGB output consistently for both screen (`frame.target === null`) and offscreen export (`frame.target !== null`).
   - Clamp and validate all incoming parameters inside `deserializeParams(raw)` so preset loading and external JSON imports can never corrupt GPU state.
   - Dispose all `BufferGeometry`, `Material`, and `WebGLRenderTarget` allocations inside `dispose()`.
2. **Register the factory** in `src/engine/generators/registry.ts`:
   - Add the factory to `createDefaultGeneratorRegistry()` via `registry.register(() => new MyGenerator(), meta)`.
   - Flip the catalog entry's `status` in `GENERATOR_CATALOG` from `'planned'` to `'implemented'`.
3. **Expose controls & presets**:
   - Add parameter defaults and presets under `src/presets/`.
   - Wire generator-specific parameter groups into `RightPanel` (or generate controls directly from `parameterSpecs`).
4. **Verify extensibility**:
   - Add unit tests in `src/__tests__/` confirming registration, clamping, reset, and disposal. See `src/__tests__/generatorRegistry.test.ts` for a minimal fixture example.

---

## 2. Adding a New Signal Analyzer (Phase 02+ Depth, Motion, Edges)

Every analysis stage implements `SignalAnalyzer` (`src/types/index.ts`):

```ts
export interface SignalAnalyzer {
  readonly id: string;
  readonly signalType: AnalysisSignalType;
  process(
    renderer: THREE.WebGLRenderer,
    inputTexture: THREE.Texture | null,
    inputWidth: number,
    inputHeight: number,
    sourceId: string,
    params: AnalysisParams,
    composition: CompositionSettings,
    dt: number,
    timestamp: number,
    options?: AnalysisProcessOptions,
  ): AnalysisFrame;
  resetTemporal(): void;
  dispose(): void;
}
```

### Guidelines for New Analyzers

- Return a normalized `AnalysisFrame` with accurate `width`, `height`, `aspect`, `signalType`, `normalizationRange`, `timestamp`, `sourceId`, and `quality`.
- Respect `options?.freezeTemporal === true` during offscreen PNG exports so export never advances simulation state or contaminates temporal buffers.
- Respect `params.quality` (`draft`, `standard`, `high`, `ultra`) using `computeAnalysisDimensions()` and reallocate GPU targets only when dimensions actually change.
- For ML-based analyzers (e.g., Phase 02 monocular depth estimation), run inference in a dedicated Web Worker, upload the resulting depth buffer asynchronously to a GPU texture, and decouple inference cadence from the 60 FPS WebGL render loop.
