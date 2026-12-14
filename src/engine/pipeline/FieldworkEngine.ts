import * as THREE from 'three';
import { LuminanceAnalyzer } from '@/engine/analysis/LuminanceAnalyzer';
import type { GeneratorRegistry } from '@/engine/generators/GeneratorRegistry';
import { createDefaultGeneratorRegistry } from '@/engine/generators/registry';
import { ImageInput } from '@/engine/inputs/ImageInput';
import { ProceduralInput } from '@/engine/inputs/ProceduralInput';
import { WebcamInput } from '@/engine/inputs/WebcamInput';
import {
  getMaxExportDimension,
  renderOffscreenPng,
} from '@/engine/output/CaptureService';
import type {
  AnalysisFrame,
  AnalysisParams,
  CompositionSettings,
  ExportRequest,
  ExportResult,
  InputSource,
  InputSourceKind,
  InputSourceStatus,
  PerformanceTelemetry,
  SignalAnalyzer,
  VisualGenerator,
} from '@/types';
import {
  DEFAULT_COMPOSITION,
  resolveCompositionAspect,
} from '@/utils/composition';
import { computeExportDimensions } from '@/utils/exportDimensions';
import { DEFAULT_ANALYSIS_PARAMS } from '@/utils/parameters';
import { MAX_SIMULATION_DT } from '@/utils/smoothing';

export interface EngineCallbacks {
  onTelemetry: (telemetry: PerformanceTelemetry) => void;
  onInputStatus: (status: InputSourceStatus) => void;
}

export interface EngineOptions {
  registry?: GeneratorRegistry;
  analyzer?: SignalAnalyzer;
  initialGeneratorId?: string;
}

/**
 * FIELDWORK Core Graphics Engine (v0.2.0).
 *
 * Strictly decoupled from React and concrete generator implementations.
 * Orchestrates the modular pipeline:
 *   INPUT -> SIGNAL ANALYZER -> VISUAL GENERATOR (via Registry) -> OUTPUT
 *
 * Guarantees:
 * - Transactional async input switching via generation IDs (latest request wins;
 *   stale webcam streams & textures are immediately disposed).
 * - Guaranteed valid initial frame even when switching inputs while frozen.
 * - Preserves the previous working input on invalid image import.
 * - Full multi-pass renderer.info telemetry (no autoReset truncation).
 * - Non-advancing, non-contaminating independent-resolution offscreen PNG export.
 */
export class FieldworkEngine {
  private renderer: THREE.WebGLRenderer;
  private registry: GeneratorRegistry;
  private analyzer: SignalAnalyzer;
  private generator: VisualGenerator<Record<string, unknown>>;
  private callbacks: EngineCallbacks;

  private activeInput: InputSource | null = null;
  private inputRequestId = 0;

  private analysisParams: AnalysisParams = { ...DEFAULT_ANALYSIS_PARAMS };
  private composition: CompositionSettings = { ...DEFAULT_COMPOSITION };
  private generatorParams: Record<string, unknown> = {};

  private viewportWidth = 1;
  private viewportHeight = 1;
  private pixelRatio = 1;

  private rafId: number | null = null;
  private disposed = false;
  private lastFrameTs = 0;
  private elapsed = 0;
  private lastAnalysisFrame: AnalysisFrame | null = null;

  // Rolling performance counters (emitted ~4 Hz)
  private frameCounter = 0;
  private telemetryWindowStart = 0;
  private smoothedFrameMs = 16.67;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: EngineCallbacks,
    options?: EngineOptions,
  ) {
    this.callbacks = callbacks;
    this.registry = options?.registry ?? createDefaultGeneratorRegistry();
    this.analyzer = options?.analyzer ?? new LuminanceAnalyzer();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const initialId = options?.initialGeneratorId ?? 'topography';
    this.generator = this.registry.create(initialId);
    this.generatorParams = this.generator.getParams();
  }

  async start(initialWidth: number, initialHeight: number): Promise<void> {
    if (this.disposed) return;

    this.resize(initialWidth, initialHeight);
    this.generator.init({
      renderer: this.renderer,
      width: this.viewportWidth,
      height: this.viewportHeight,
      pixelRatio: this.pixelRatio,
    });
    this.generator.setParams(this.generatorParams);

    await this.setInputSource('procedural');
    if (this.disposed) return;

    const now = performance.now();
    this.lastFrameTs = now;
    this.telemetryWindowStart = now;
    this.loop(now);
  }

  setGenerator(generatorId: string, params?: Record<string, unknown>): void {
    if (this.disposed || this.generator.id === generatorId) return;
    if (!this.registry.has(generatorId)) return;

    const next = this.registry.create(generatorId);
    next.init({
      renderer: this.renderer,
      width: this.viewportWidth,
      height: this.viewportHeight,
      pixelRatio: this.pixelRatio,
    });
    if (params) {
      next.setParams(next.deserializeParams(params));
    }

    const prev = this.generator;
    this.generator = next;
    this.generatorParams = next.getParams();
    prev.dispose();
  }

  setGeneratorParams<T extends object>(params: T): void {
    const validated = this.generator.deserializeParams({ ...(params as Record<string, unknown>) });
    this.generatorParams = validated;
    this.generator.setParams(validated);
  }

  setAnalysisParams(params: AnalysisParams): void {
    this.analysisParams = { ...params };
  }

  setComposition(composition: CompositionSettings): void {
    this.composition = { ...composition };
  }

  resize(width: number, height: number): void {
    const safeWidth = Math.max(1, Math.floor(width));
    const safeHeight = Math.max(1, Math.floor(height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewportWidth = safeWidth;
    this.viewportHeight = safeHeight;
    this.pixelRatio = dpr;

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(safeWidth, safeHeight, false);
    this.generator.resize(safeWidth, safeHeight, dpr);
  }

  getMaxExportDimension(): number {
    return getMaxExportDimension(this.renderer);
  }

  async setInputSource(kind: InputSourceKind): Promise<InputSourceStatus> {
    if (this.disposed) {
      return this.getActiveInputStatus();
    }

    if (this.activeInput?.kind === kind && kind !== 'webcam') {
      const status = this.activeInput.getStatus();
      this.callbacks.onInputStatus(status);
      return status;
    }

    const requestId = ++this.inputRequestId;

    // Release existing webcam before opening a fresh webcam stream to avoid device lock
    if (kind === 'webcam' && this.activeInput?.kind === 'webcam') {
      this.releaseActiveInput();
    }

    const candidate: InputSource =
      kind === 'procedural'
        ? new ProceduralInput()
        : kind === 'webcam'
          ? new WebcamInput()
          : new ImageInput();

    try {
      await candidate.activate();

      if (this.disposed || requestId !== this.inputRequestId) {
        candidate.dispose();
        return this.getActiveInputStatus();
      }

      this.commitInputSource(candidate);
      return candidate.getStatus();
    } catch (err) {
      const errMsg =
        candidate.getStatus().error ||
        (err instanceof Error ? err.message : 'Input activation failed.');
      candidate.dispose();

      if (this.disposed || requestId !== this.inputRequestId) {
        return this.getActiveInputStatus();
      }

      return this.recoverAfterInputFailure(errMsg);
    }
  }

  async loadImageFile(file: File): Promise<InputSourceStatus> {
    if (this.disposed) {
      return this.getActiveInputStatus();
    }

    const requestId = ++this.inputRequestId;
    const candidate = new ImageInput();

    try {
      await candidate.loadFile(file);

      if (this.disposed || requestId !== this.inputRequestId) {
        candidate.dispose();
        return this.getActiveInputStatus();
      }

      this.commitInputSource(candidate);
      return candidate.getStatus();
    } catch (err) {
      const errMsg =
        candidate.getStatus().error ||
        (err instanceof Error ? err.message : 'Unable to load local image.');
      candidate.dispose();

      if (this.disposed || requestId !== this.inputRequestId) {
        return this.getActiveInputStatus();
      }

      return this.recoverAfterInputFailure(errMsg);
    }
  }

  getActiveInputStatus(): InputSourceStatus {
    if (!this.activeInput) {
      return {
        kind: 'procedural',
        sourceId: 'none',
        label: 'NONE',
        detail: 'UNINITIALIZED',
        width: 0,
        height: 0,
        ready: false,
        error: null,
      };
    }
    return this.activeInput.getStatus();
  }

  async exportStill(request: ExportRequest): Promise<ExportResult> {
    if (this.disposed) {
      throw new Error('Cannot export from a disposed engine.');
    }

    const compAspect = resolveCompositionAspect(
      this.composition,
      this.viewportWidth,
      this.viewportHeight,
    );
    const maxTextureSize = this.getMaxExportDimension();

    const { width, height } = computeExportDimensions({
      preset: request.preset,
      compositionAspect: compAspect,
      viewportRenderWidth: Math.round(this.viewportWidth * this.pixelRatio),
      viewportRenderHeight: Math.round(this.viewportHeight * this.pixelRatio),
      customWidth: request.customWidth,
      customHeight: request.customHeight,
      lockAspect: request.lockAspect,
      maxTextureSize,
    });

    // Obtain current analyzed signal WITHOUT advancing simulation time or contaminating temporal history
    const inputTexture = this.activeInput?.getTexture() ?? null;
    const dims = this.activeInput?.getDimensions() ?? { width: 512, height: 340 };
    const sourceId = this.activeInput?.sourceId ?? 'none';

    const analysis = this.analyzer.process(
      this.renderer,
      inputTexture,
      dims.width,
      dims.height,
      sourceId,
      this.analysisParams,
      this.composition,
      0,
      this.elapsed,
      {
        freezeTemporal: true,
        targetAspect: compAspect,
      },
    );

    const result = await renderOffscreenPng({
      renderer: this.renderer,
      generator: this.generator,
      analysis,
      composition: this.composition,
      width,
      height,
      referencePreviewHeight: this.viewportHeight,
      presetName: request.presetName,
      elapsed: this.elapsed,
    });

    // Restore live viewport sizing & render one clean frame back to screen
    this.generator.resize(this.viewportWidth, this.viewportHeight, this.pixelRatio);
    this.renderCurrentFrameToScreen(analysis);

    return result;
  }

  dispose(): void {
    this.disposed = true;
    // Invalidate any in-flight async activations
    this.inputRequestId++;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.releaseActiveInput();
    this.analyzer.dispose();
    this.generator.dispose();
    this.renderer.dispose();
  }

  private commitInputSource(next: InputSource): void {
    this.releaseActiveInput();
    this.activeInput = next;
    // Warm up one valid initial frame immediately so switching inputs while frozen never shows blank buffers
    next.update(this.renderer, 0, this.elapsed);
    this.analyzer.resetTemporal();
    this.callbacks.onInputStatus(next.getStatus());
  }

  private async recoverAfterInputFailure(errorMessage: string): Promise<InputSourceStatus> {
    // Preserve previous working input whenever possible
    if (this.activeInput && this.activeInput.getStatus().ready) {
      const preserved: InputSourceStatus = {
        ...this.activeInput.getStatus(),
        error: errorMessage,
      };
      this.callbacks.onInputStatus(preserved);
      return preserved;
    }

    // Otherwise fall back cleanly to procedural terrain
    const fallback = new ProceduralInput();
    await fallback.activate();
    if (this.disposed) {
      fallback.dispose();
      return this.getActiveInputStatus();
    }
    this.commitInputSource(fallback);
    const merged: InputSourceStatus = {
      ...fallback.getStatus(),
      error: errorMessage,
    };
    this.callbacks.onInputStatus(merged);
    return merged;
  }

  private releaseActiveInput(): void {
    if (this.activeInput) {
      this.activeInput.dispose();
      this.activeInput = null;
    }
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDeltaMs = Math.max(0.1, now - this.lastFrameTs);
    this.lastFrameTs = now;
    const dt = Math.min(rawDeltaMs / 1000, MAX_SIMULATION_DT);

    this.renderSingleFrame(dt);

    // Measure actual CPU frame interval without triggering per-frame React updates
    this.smoothedFrameMs = this.smoothedFrameMs * 0.9 + rawDeltaMs * 0.1;
    this.frameCounter++;

    const windowElapsed = now - this.telemetryWindowStart;
    if (windowElapsed >= 250) {
      const fps = (this.frameCounter * 1000) / windowElapsed;
      const info = this.renderer.info;
      this.callbacks.onTelemetry({
        fps,
        frameTimeMs: this.smoothedFrameMs,
        renderWidth: Math.round(this.viewportWidth * this.pixelRatio),
        renderHeight: Math.round(this.viewportHeight * this.pixelRatio),
        analysisWidth: this.lastAnalysisFrame?.width ?? 0,
        analysisHeight: this.lastAnalysisFrame?.height ?? 0,
        analysisQuality: this.analysisParams.quality,
        pixelRatio: this.pixelRatio,
        activeInput: this.activeInput?.label ?? 'NONE',
        activeGenerator: `${this.generator.code} ${this.generator.name}`,
        activeAnalysis: this.analyzer.signalType,
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        textures: info.memory.textures,
        geometries: info.memory.geometries,
      });
      this.frameCounter = 0;
      this.telemetryWindowStart = now;
    }
  };

  private renderSingleFrame(dt: number): void {
    // Reset renderer stats once at the beginning of the full multi-pass frame
    this.renderer.info.reset();

    if (!this.analysisParams.freeze) {
      this.elapsed += dt;
      this.activeInput?.update(this.renderer, dt, this.elapsed);
    }

    const inputTexture = this.activeInput?.getTexture() ?? null;
    const dims = this.activeInput?.getDimensions() ?? { width: 512, height: 340 };
    const sourceId = this.activeInput?.sourceId ?? 'none';
    const targetAspect = resolveCompositionAspect(
      this.composition,
      this.viewportWidth,
      this.viewportHeight,
    );

    const analysis = this.analyzer.process(
      this.renderer,
      inputTexture,
      dims.width,
      dims.height,
      sourceId,
      this.analysisParams,
      this.composition,
      dt,
      this.elapsed,
      { targetAspect },
    );
    this.lastAnalysisFrame = analysis;

    this.renderCurrentFrameToScreen(analysis, dt);
  }

  private renderCurrentFrameToScreen(analysis: AnalysisFrame, dt = 0): void {
    this.generator.render({
      renderer: this.renderer,
      target: null,
      analysis,
      composition: this.composition,
      viewportWidth: this.viewportWidth,
      viewportHeight: this.viewportHeight,
      pixelRatio: this.pixelRatio,
      elapsed: this.elapsed,
      dt,
    });
  }
}
