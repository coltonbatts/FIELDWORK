import type * as THREE from 'three';

export type InputSourceKind = 'procedural' | 'webcam' | 'image';

export type AnalysisSignalType =
  | 'luminance'
  | 'depth'
  | 'motion'
  | 'edges'
  | 'segmentation'
  | 'optical-flow';

export type AnalysisQuality = 'draft' | 'standard' | 'high' | 'ultra';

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
  supportedSignals: readonly AnalysisSignalType[];
}

export type CompositionFormat =
  | 'free'
  | '1:1'
  | '3:2'
  | '4:3'
  | '16:9'
  | '2.39:1'
  | '9:16'
  | 'custom';

export type CompositionFitMode = 'contain' | 'cover';

export interface CompositionGuides {
  thirds: boolean;
  crosshair: boolean;
  safeMargins: boolean;
}

export interface CompositionSettings {
  format: CompositionFormat;
  customAspectWidth: number;
  customAspectHeight: number;
  fitMode: CompositionFitMode;
  scale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
}

export interface ViewportNavigation {
  zoom: number;
  panX: number;
  panY: number;
}

export interface AnalysisParams {
  brightness: number;
  contrast: number;
  invert: boolean;
  smoothing: number;
  mirror: boolean;
  freeze: boolean;
  quality: AnalysisQuality;
}

export interface TopographyGeneratorParams {
  lineCount: number;
  lineThickness: number;
  amplitude: number;
  sampleResolution: number;
  perspective: number;
  occlusion: boolean;
  backgroundColor: string;
  foregroundColor: string;
}

/**
 * Unified flat view of Topography + Analysis parameters kept for clean UI binding.
 */
export interface TopographyParams extends TopographyGeneratorParams {
  brightness: number;
  contrast: number;
  invert: boolean;
  smoothing: number;
  mirror: boolean;
  freeze: boolean;
}

export interface InputSourceStatus {
  kind: InputSourceKind;
  sourceId: string;
  label: string;
  detail: string;
  width: number;
  height: number;
  ready: boolean;
  error: string | null;
}

export interface InputSource {
  readonly kind: InputSourceKind;
  readonly sourceId: string;
  readonly label: string;
  activate(): Promise<void>;
  update(renderer: THREE.WebGLRenderer, dt: number, elapsed: number): void;
  getTexture(): THREE.Texture | null;
  getDimensions(): { width: number; height: number };
  getStatus(): InputSourceStatus;
  dispose(): void;
}

export interface AnalysisFrame {
  texture: THREE.Texture;
  width: number;
  height: number;
  aspect: number;
  signalType: AnalysisSignalType;
  normalizationRange: [number, number];
  timestamp: number;
  sourceId: string;
  quality: AnalysisQuality;
}

export interface AnalysisProcessOptions {
  freezeTemporal?: boolean;
  targetAspect?: number;
}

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

export interface NumericParamSpec<TKey extends string = string> {
  kind: 'number';
  key: TKey;
  label: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
  unit?: string;
}

export interface BooleanParamSpec<TKey extends string = string> {
  kind: 'boolean';
  key: TKey;
  label: string;
  onLabel?: string;
  offLabel?: string;
}

export interface ColorParamSpec<TKey extends string = string> {
  kind: 'color';
  key: TKey;
  label: string;
}

export type ParameterSpec<TKey extends string = string> =
  | NumericParamSpec<TKey>
  | BooleanParamSpec<TKey>
  | ColorParamSpec<TKey>;

export interface GeneratorInitContext {
  renderer: THREE.WebGLRenderer;
  width: number;
  height: number;
  pixelRatio: number;
}

export interface GeneratorRenderFrame {
  renderer: THREE.WebGLRenderer;
  target: THREE.WebGLRenderTarget | null;
  analysis: AnalysisFrame;
  composition: CompositionSettings;
  viewportWidth: number;
  viewportHeight: number;
  pixelRatio: number;
  elapsed: number;
  dt: number;
}

export interface VisualGenerator<TParams extends object = Record<string, unknown>> {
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

export type ExportResolutionPreset =
  | 'viewport'
  | '1080p'
  | '2160p'
  | '4096-long'
  | 'custom';

export interface ExportRequest {
  preset: ExportResolutionPreset;
  customWidth: number;
  customHeight: number;
  lockAspect: boolean;
  presetName?: string;
}

export interface ExportResult {
  filename: string;
  width: number;
  height: number;
  bytes: number;
}

export type PresetKind = 'factory' | 'custom';

export interface FieldworkPreset {
  schemaVersion: 1;
  id: string;
  name: string;
  code?: string;
  kind: PresetKind;
  generatorId: GeneratorId;
  generatorParams: TopographyGeneratorParams;
  analysisParams: Omit<AnalysisParams, 'freeze'>;
  composition: CompositionSettings;
  createdAt: string;
  updatedAt: string;
  description?: string;
}

export interface PerformanceTelemetry {
  fps: number;
  frameTimeMs: number;
  renderWidth: number;
  renderHeight: number;
  analysisWidth: number;
  analysisHeight: number;
  analysisQuality: AnalysisQuality;
  pixelRatio: number;
  activeInput: string;
  activeGenerator: string;
  activeAnalysis: AnalysisSignalType;
  drawCalls: number;
  triangles: number;
  textures: number;
  geometries: number;
}
