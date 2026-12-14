import * as THREE from 'three';
import { FULLSCREEN_QUAD_VERTEX } from '@/shaders/proceduralField.glsl';
import {
  LUMINANCE_ANALYSIS_FRAGMENT,
  SNAPSHOT_COPY_FRAGMENT,
} from '@/shaders/luminanceAnalysis.glsl';
import type {
  AnalysisFrame,
  AnalysisParams,
  AnalysisProcessOptions,
  AnalysisQuality,
  CompositionSettings,
  SignalAnalyzer,
} from '@/types';
import { computeAnalysisDimensions } from '@/utils/composition';
import { computeTemporalAlpha } from '@/utils/smoothing';

const DEFAULT_TARGET_ASPECT = 512 / 340;

function createRenderTarget(width: number, height: number): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
  });
  target.texture.wrapS = THREE.ClampToEdgeWrapping;
  target.texture.wrapT = THREE.ClampToEdgeWrapping;
  return target;
}

/**
 * GPU Luminance Analyzer (Phase 01.5 — Interchangeable SignalAnalyzer).
 *
 * - Supports dynamic AnalysisQuality (`draft`, `standard`, `high`, `ultra`) with
 *   reallocation strictly on dimension change and safe GPU disposal.
 * - Preserves a valid frozen snapshot even when changing analysis quality.
 * - Applies non-destructive composition framing on GPU.
 * - Uses frame-rate-independent dt-based temporal smoothing anchored to 60 FPS.
 * - Supports non-contaminating export reads (`freezeTemporal: true`).
 */
export class LuminanceAnalyzer implements SignalAnalyzer {
  readonly id = 'luminance-2d';
  readonly signalType = 'luminance' as const;

  private width = 512;
  private height = 340;
  private currentQuality: AnalysisQuality = 'standard';

  private snapshotTarget: THREE.WebGLRenderTarget;
  private fieldTargets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private activeIndex = 0;
  private hasSnapshot = false;
  private hasProcessedField = false;
  private snapshotAspect = DEFAULT_TARGET_ASPECT;
  private needsTemporalReset = true;

  private quadGeo: THREE.PlaneGeometry;
  private quadCamera: THREE.OrthographicCamera;

  private copyScene: THREE.Scene;
  private copyMaterial: THREE.ShaderMaterial;

  private analysisScene: THREE.Scene;
  private analysisMaterial: THREE.ShaderMaterial;

  constructor() {
    this.snapshotTarget = createRenderTarget(this.width, this.height);
    this.fieldTargets = [
      createRenderTarget(this.width, this.height),
      createRenderTarget(this.width, this.height),
    ];

    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.copyMaterial = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_QUAD_VERTEX,
      fragmentShader: SNAPSHOT_COPY_FRAGMENT,
      uniforms: {
        uSource: { value: null },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.copyScene = new THREE.Scene();
    this.copyScene.add(new THREE.Mesh(this.quadGeo, this.copyMaterial));

    this.analysisMaterial = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_QUAD_VERTEX,
      fragmentShader: LUMINANCE_ANALYSIS_FRAGMENT,
      uniforms: {
        uCurrentInput: { value: this.snapshotTarget.texture },
        uPreviousField: { value: this.fieldTargets[0].texture },
        uInputAspect: { value: DEFAULT_TARGET_ASPECT },
        uTargetAspect: { value: DEFAULT_TARGET_ASPECT },
        uFitMode: { value: 0 },
        uScale: { value: 1 },
        uOffset: { value: new THREE.Vector2(0, 0) },
        uRotation: { value: 0 },
        uMirror: { value: 0 },
        uBrightness: { value: 0 },
        uContrast: { value: 1 },
        uInvert: { value: 0 },
        uTemporalAlpha: { value: 0.48 },
        uResetTemporal: { value: 1 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.analysisScene = new THREE.Scene();
    this.analysisScene.add(new THREE.Mesh(this.quadGeo, this.analysisMaterial));
  }

  resetTemporal(): void {
    this.needsTemporalReset = true;
    this.hasSnapshot = false;
    this.hasProcessedField = false;
  }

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
  ): AnalysisFrame {
    const freezeTemporal = options?.freezeTemporal === true;
    const targetAspect =
      composition.format === 'free'
        ? DEFAULT_TARGET_ASPECT
        : options?.targetAspect ?? DEFAULT_TARGET_ASPECT;

    // For offscreen export: return the already-computed live field without touching
    // temporal history or advancing simulation state.
    if (freezeTemporal && this.hasProcessedField) {
      return {
        texture: this.fieldTargets[this.activeIndex].texture,
        width: this.width,
        height: this.height,
        aspect: this.width / Math.max(1, this.height),
        signalType: 'luminance',
        normalizationRange: [0, 1],
        timestamp,
        sourceId,
        quality: this.currentQuality,
      };
    }

    this.ensureTargetResolution(renderer, params.quality, targetAspect, params.freeze);

    const prevTarget = renderer.getRenderTarget();

    // Update GPU input snapshot when live, or capture the first frame if frozen
    if (inputTexture && (!params.freeze || !this.hasSnapshot)) {
      this.copyMaterial.uniforms.uSource.value = inputTexture;
      renderer.setRenderTarget(this.snapshotTarget);
      renderer.render(this.copyScene, this.quadCamera);
      this.hasSnapshot = true;
      this.snapshotAspect =
        inputWidth > 0 && inputHeight > 0 ? inputWidth / inputHeight : DEFAULT_TARGET_ASPECT;
    }

    const readTarget = this.fieldTargets[this.activeIndex];
    const writeIndex = 1 - this.activeIndex;
    const writeTarget = this.fieldTargets[writeIndex];

    const temporalAlpha = computeTemporalAlpha(params.smoothing, dt);

    this.analysisMaterial.uniforms.uCurrentInput.value = this.snapshotTarget.texture;
    this.analysisMaterial.uniforms.uPreviousField.value = readTarget.texture;
    this.analysisMaterial.uniforms.uInputAspect.value = this.snapshotAspect;
    this.analysisMaterial.uniforms.uTargetAspect.value = this.width / Math.max(1, this.height);
    this.analysisMaterial.uniforms.uFitMode.value = composition.fitMode === 'cover' ? 1.0 : 0.0;
    this.analysisMaterial.uniforms.uScale.value = composition.scale;
    this.analysisMaterial.uniforms.uOffset.value.set(composition.offsetX, composition.offsetY);
    this.analysisMaterial.uniforms.uRotation.value = (composition.rotation * Math.PI) / 180;
    this.analysisMaterial.uniforms.uMirror.value = params.mirror ? 1.0 : 0.0;
    this.analysisMaterial.uniforms.uBrightness.value = params.brightness;
    this.analysisMaterial.uniforms.uContrast.value = params.contrast;
    this.analysisMaterial.uniforms.uInvert.value = params.invert ? 1.0 : 0.0;
    this.analysisMaterial.uniforms.uTemporalAlpha.value = temporalAlpha;
    this.analysisMaterial.uniforms.uResetTemporal.value =
      this.needsTemporalReset || params.freeze ? 1.0 : 0.0;

    renderer.setRenderTarget(writeTarget);
    renderer.render(this.analysisScene, this.quadCamera);
    renderer.setRenderTarget(prevTarget);

    this.activeIndex = writeIndex;
    this.needsTemporalReset = false;
    this.hasProcessedField = true;

    return {
      texture: writeTarget.texture,
      width: this.width,
      height: this.height,
      aspect: this.width / Math.max(1, this.height),
      signalType: 'luminance',
      normalizationRange: [0, 1],
      timestamp,
      sourceId,
      quality: this.currentQuality,
    };
  }

  dispose(): void {
    this.snapshotTarget.dispose();
    this.fieldTargets[0].dispose();
    this.fieldTargets[1].dispose();
    this.quadGeo.dispose();
    this.copyMaterial.dispose();
    this.analysisMaterial.dispose();
  }

  private ensureTargetResolution(
    renderer: THREE.WebGLRenderer,
    quality: AnalysisQuality,
    targetAspect: number,
    isFrozen: boolean,
  ): void {
    const maxTex = renderer.capabilities?.maxTextureSize || 4096;
    const { width: nextW, height: nextH } = computeAnalysisDimensions(quality, targetAspect, maxTex);

    this.currentQuality = quality;
    if (nextW === this.width && nextH === this.height) {
      return;
    }

    const prevTarget = renderer.getRenderTarget();
    const nextSnapshot = createRenderTarget(nextW, nextH);
    const nextFieldA = createRenderTarget(nextW, nextH);
    const nextFieldB = createRenderTarget(nextW, nextH);

    // Preserve frozen frame cleanly across resolution reallocations
    if (this.hasSnapshot) {
      this.copyMaterial.uniforms.uSource.value = this.snapshotTarget.texture;
      renderer.setRenderTarget(nextSnapshot);
      renderer.render(this.copyScene, this.quadCamera);
    }

    // Preserve smoothed temporal continuity if live
    if (this.hasProcessedField && !isFrozen) {
      this.copyMaterial.uniforms.uSource.value = this.fieldTargets[this.activeIndex].texture;
      renderer.setRenderTarget(nextFieldA);
      renderer.render(this.copyScene, this.quadCamera);
    } else {
      this.needsTemporalReset = true;
    }

    renderer.setRenderTarget(prevTarget);

    // Dispose old GPU targets immediately after replacement
    this.snapshotTarget.dispose();
    this.fieldTargets[0].dispose();
    this.fieldTargets[1].dispose();

    this.snapshotTarget = nextSnapshot;
    this.fieldTargets = [nextFieldA, nextFieldB];
    this.activeIndex = 0;
    this.width = nextW;
    this.height = nextH;
  }
}
