import type * as THREE from 'three';

export type InputSourceKind = 'procedural' | 'webcam' | 'image';

export type ElevationSignalMode = 'luminance' | 'depth';

export type GeneratorId =
  | 'topography'
  | 'point-field'
  | 'afterimage'
  | 'contour'
  | 'displacement';

export type GeneratorStatus = 'implemented' | 'planned';

export interface GeneratorDescriptor {
  id: GeneratorId;
  code: string;
  name: string;
  status: GeneratorStatus;
  phase: string;
  description: string;
}

export interface TopographyParams {
  lineCount: number;
  lineThickness: number;
  amplitude: number;
  sampleResolution: number;
  brightness: number;
  contrast: number;
  invert: boolean;
  smoothing: number;
  perspective: number;
  occlusion: boolean;
  backgroundColor: string;
  foregroundColor: string;
  mirror: boolean;
  freeze: boolean;
}

export interface InputSourceStatus {
  kind: InputSourceKind;
  label: string;
  detail: string;
  width: number;
  height: number;
  ready: boolean;
  error: string | null;
}

export interface InputSource {
  readonly kind: InputSourceKind;
  readonly label: string;
  activate(): Promise<void>;
  update(renderer: THREE.WebGLRenderer, dt: number, elapsed: number): void;
  getTexture(): THREE.Texture | null;
  getDimensions(): { width: number; height: number };
  getStatus(): InputSourceStatus;
  dispose(): void;
}

export interface AnalysisOutput {
  texture: THREE.Texture;
  elevationMode: ElevationSignalMode;
  width: number;
  height: number;
  aspect: number;
}

export interface RenderContext {
  renderer: THREE.WebGLRenderer;
  analysis: AnalysisOutput;
  viewportWidth: number;
  viewportHeight: number;
  pixelRatio: number;
  elapsed: number;
  dt: number;
}

export interface VisualGenerator<TParams = Record<string, unknown>> {
  readonly id: GeneratorId;
  readonly code: string;
  readonly name: string;
  init(renderer: THREE.WebGLRenderer, width: number, height: number): void;
  setParams(params: TParams): void;
  render(context: RenderContext): void;
  resize(width: number, height: number, pixelRatio: number): void;
  dispose(): void;
}

export interface PerformanceTelemetry {
  fps: number;
  frameTimeMs: number;
  renderWidth: number;
  renderHeight: number;
  pixelRatio: number;
  drawCalls: number;
  triangles: number;
}
