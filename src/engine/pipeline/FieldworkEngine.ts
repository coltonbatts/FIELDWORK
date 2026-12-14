import * as THREE from 'three';
import { LuminanceAnalyzer } from '@/engine/analysis/LuminanceAnalyzer';
import { TopographyGenerator } from '@/engine/generators/TopographyGenerator';
import { ImageInput } from '@/engine/inputs/ImageInput';
import { ProceduralInput } from '@/engine/inputs/ProceduralInput';
import { WebcamInput } from '@/engine/inputs/WebcamInput';
import { exportCanvasToPng } from '@/engine/output/CaptureService';
import { DEFAULT_TOPOGRAPHY_PARAMS } from '@/presets/topographyPresets';
import type {
  InputSource,
  InputSourceKind,
  InputSourceStatus,
  PerformanceTelemetry,
  TopographyParams,
} from '@/types';

export interface EngineCallbacks {
  onTelemetry: (telemetry: PerformanceTelemetry) => void;
  onInputStatus: (status: InputSourceStatus) => void;
}

/**
 * FIELDWORK Core Graphics Engine.
 *
 * Strictly decoupled from React. Orchestrates the modular pipeline:
 *   INPUT -> ANALYSIS -> VISUAL GENERATOR -> OUTPUT
 *
 * Ensures proper GPU & MediaStream disposal when switching inputs or unmounting,
 * and reports throttled performance metrics to the UI without per-frame React updates.
 */
export class FieldworkEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private analyzer: LuminanceAnalyzer;
  private generator: TopographyGenerator;
  private callbacks: EngineCallbacks;

  private activeInput: InputSource | null = null;
  private params: TopographyParams = { ...DEFAULT_TOPOGRAPHY_PARAMS };

  private viewportWidth = 1;
  private viewportHeight = 1;
  private pixelRatio = 1;

  private rafId: number | null = null;
  private disposed = false;
  private lastFrameTs = 0;
  private elapsed = 0;

  // Rolling performance counters (emitted ~4 Hz)
  private frameCounter = 0;
  private telemetryWindowStart = 0;
  private smoothedFrameMs = 16.67;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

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
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.analyzer = new LuminanceAnalyzer();
    this.generator = new TopographyGenerator();
  }

  async start(initialWidth: number, initialHeight: number): Promise<void> {
    this.resize(initialWidth, initialHeight);
    this.generator.init(this.renderer, this.viewportWidth, this.viewportHeight);
    this.generator.setParams(this.params);

    await this.setInputSource('procedural');

    const now = performance.now();
    this.lastFrameTs = now;
    this.telemetryWindowStart = now;
    this.loop(now);
  }

  setParams(params: TopographyParams): void {
    this.params = { ...params };
    this.generator.setParams(this.params);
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

  async setInputSource(kind: InputSourceKind): Promise<InputSourceStatus> {
    if (this.activeInput?.kind === kind && kind !== 'webcam') {
      const status = this.activeInput.getStatus();
      this.callbacks.onInputStatus(status);
      return status;
    }

    // Always dispose previous input cleanly (releases webcam tracks & GPU textures)
    this.releaseActiveInput();
    this.analyzer.resetTemporal();

    let next: InputSource;
    if (kind === 'procedural') {
      next = new ProceduralInput();
    } else if (kind === 'webcam') {
      next = new WebcamInput();
    } else {
      next = new ImageInput();
    }

    try {
      await next.activate();
      this.activeInput = next;
      const status = next.getStatus();
      this.callbacks.onInputStatus(status);
      return status;
    } catch (err) {
      const failedStatus = next.getStatus();
      next.dispose();
      // Fall back safely to procedural source so viewport never stalls or crashes
      const fallback = new ProceduralInput();
      await fallback.activate();
      this.activeInput = fallback;
      const mergedErrorStatus: InputSourceStatus = {
        ...fallback.getStatus(),
        error: failedStatus.error || (err instanceof Error ? err.message : 'Input activation failed.'),
      };
      this.callbacks.onInputStatus(mergedErrorStatus);
      return mergedErrorStatus;
    }
  }

  async loadImageFile(file: File): Promise<InputSourceStatus> {
    let imageInput: ImageInput;

    if (this.activeInput instanceof ImageInput) {
      imageInput = this.activeInput;
    } else {
      this.releaseActiveInput();
      imageInput = new ImageInput();
      this.activeInput = imageInput;
    }

    this.analyzer.resetTemporal();
    await imageInput.loadFile(file);
    const status = imageInput.getStatus();
    this.callbacks.onInputStatus(status);
    return status;
  }

  getActiveInputStatus(): InputSourceStatus {
    if (!this.activeInput) {
      return {
        kind: 'procedural',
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

  async capturePng(): Promise<string> {
    // Render one clean synchronous frame right before reading canvas buffer
    this.renderSingleFrame(0);
    return exportCanvasToPng(this.canvas, this.generator.code, this.generator.name);
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.releaseActiveInput();
    this.analyzer.dispose();
    this.generator.dispose();
    this.renderer.dispose();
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
    const dt = Math.min(rawDeltaMs / 1000, 0.05);

    this.renderSingleFrame(dt);

    // Measure actual frame pacing without triggering per-frame React state updates
    this.smoothedFrameMs = this.smoothedFrameMs * 0.9 + rawDeltaMs * 0.1;
    this.frameCounter++;

    const windowElapsed = now - this.telemetryWindowStart;
    if (windowElapsed >= 250) {
      const fps = (this.frameCounter * 1000) / windowElapsed;
      this.callbacks.onTelemetry({
        fps,
        frameTimeMs: this.smoothedFrameMs,
        renderWidth: Math.round(this.viewportWidth * this.pixelRatio),
        renderHeight: Math.round(this.viewportHeight * this.pixelRatio),
        pixelRatio: this.pixelRatio,
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
      });
      this.frameCounter = 0;
      this.telemetryWindowStart = now;
    }
  };

  private renderSingleFrame(dt: number): void {
    if (!this.params.freeze) {
      this.elapsed += dt;
      this.activeInput?.update(this.renderer, dt, this.elapsed);
    }

    const inputTexture = this.activeInput?.getTexture() ?? null;
    const dims = this.activeInput?.getDimensions() ?? { width: 512, height: 340 };

    const analysis = this.analyzer.process(
      this.renderer,
      inputTexture,
      dims.width,
      dims.height,
      {
        mirror: this.params.mirror,
        brightness: this.params.brightness,
        contrast: this.params.contrast,
        invert: this.params.invert,
        smoothing: this.params.smoothing,
        freeze: this.params.freeze,
      },
    );

    this.generator.render({
      renderer: this.renderer,
      analysis,
      viewportWidth: this.viewportWidth,
      viewportHeight: this.viewportHeight,
      pixelRatio: this.pixelRatio,
      elapsed: this.elapsed,
      dt,
    });
  }
}
