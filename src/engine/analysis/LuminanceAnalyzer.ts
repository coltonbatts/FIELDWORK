import * as THREE from 'three';
import { FULLSCREEN_QUAD_VERTEX } from '@/shaders/proceduralField.glsl';
import {
  LUMINANCE_ANALYSIS_FRAGMENT,
  SNAPSHOT_COPY_FRAGMENT,
} from '@/shaders/luminanceAnalysis.glsl';
import type { AnalysisOutput } from '@/types';

const ANALYSIS_WIDTH = 512;
const ANALYSIS_HEIGHT = 340;
const ANALYSIS_ASPECT = ANALYSIS_WIDTH / ANALYSIS_HEIGHT;

export interface LuminanceAnalysisParams {
  mirror: boolean;
  brightness: number;
  contrast: number;
  invert: boolean;
  smoothing: number;
  freeze: boolean;
}

/**
 * GPU Luminance Analyzer (Phase 01 — 2D Luminance Signal).
 *
 * Pipeline stage: INPUT -> [LUMINANCE ANALYZER] -> VISUAL GENERATOR.
 * - Maintains a GPU snapshot buffer so freezing captures the exact input frame
 *   while allowing non-destructive real-time adjustment of contrast, brightness,
 *   inversion, mirror, and downstream geometry parameters.
 * - Performs ping-pong temporal exponential moving average smoothing strictly on GPU
 *   with zero CPU readbacks.
 * - Explicitly tags output as `elevationMode: 'luminance'` to distinguish simulated
 *   intensity-driven elevation from future Phase 02 monocular depth estimation.
 */
export class LuminanceAnalyzer {
  private snapshotTarget: THREE.WebGLRenderTarget;
  private fieldTargets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private activeIndex = 0;
  private hasSnapshot = false;
  private snapshotAspect = ANALYSIS_ASPECT;
  private needsTemporalReset = true;

  private quadGeo: THREE.PlaneGeometry;
  private quadCamera: THREE.OrthographicCamera;

  private copyScene: THREE.Scene;
  private copyMaterial: THREE.ShaderMaterial;

  private analysisScene: THREE.Scene;
  private analysisMaterial: THREE.ShaderMaterial;

  constructor() {
    const rtOptions: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    };

    this.snapshotTarget = new THREE.WebGLRenderTarget(ANALYSIS_WIDTH, ANALYSIS_HEIGHT, rtOptions);
    this.fieldTargets = [
      new THREE.WebGLRenderTarget(ANALYSIS_WIDTH, ANALYSIS_HEIGHT, rtOptions),
      new THREE.WebGLRenderTarget(ANALYSIS_WIDTH, ANALYSIS_HEIGHT, rtOptions),
    ];

    for (const target of [this.snapshotTarget, ...this.fieldTargets]) {
      target.texture.wrapS = THREE.ClampToEdgeWrapping;
      target.texture.wrapT = THREE.ClampToEdgeWrapping;
    }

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
        uInputAspect: { value: ANALYSIS_ASPECT },
        uTargetAspect: { value: ANALYSIS_ASPECT },
        uMirror: { value: 0 },
        uBrightness: { value: 0 },
        uContrast: { value: 1 },
        uInvert: { value: 0 },
        uSmoothing: { value: 0.5 },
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
  }

  process(
    renderer: THREE.WebGLRenderer,
    inputTexture: THREE.Texture | null,
    inputWidth: number,
    inputHeight: number,
    params: LuminanceAnalysisParams,
  ): AnalysisOutput {
    const prevTarget = renderer.getRenderTarget();

    // Update GPU input snapshot when live (or if we don't have an initial frame yet)
    if (inputTexture && (!params.freeze || !this.hasSnapshot)) {
      this.copyMaterial.uniforms.uSource.value = inputTexture;
      renderer.setRenderTarget(this.snapshotTarget);
      renderer.render(this.copyScene, this.quadCamera);
      this.hasSnapshot = true;
      this.snapshotAspect =
        inputWidth > 0 && inputHeight > 0 ? inputWidth / inputHeight : ANALYSIS_ASPECT;
    }

    const readTarget = this.fieldTargets[this.activeIndex];
    const writeIndex = 1 - this.activeIndex;
    const writeTarget = this.fieldTargets[writeIndex];

    this.analysisMaterial.uniforms.uCurrentInput.value = this.snapshotTarget.texture;
    this.analysisMaterial.uniforms.uPreviousField.value = readTarget.texture;
    this.analysisMaterial.uniforms.uInputAspect.value = this.snapshotAspect;
    this.analysisMaterial.uniforms.uTargetAspect.value = ANALYSIS_ASPECT;
    this.analysisMaterial.uniforms.uMirror.value = params.mirror ? 1.0 : 0.0;
    this.analysisMaterial.uniforms.uBrightness.value = params.brightness;
    this.analysisMaterial.uniforms.uContrast.value = params.contrast;
    this.analysisMaterial.uniforms.uInvert.value = params.invert ? 1.0 : 0.0;
    this.analysisMaterial.uniforms.uSmoothing.value = params.smoothing;
    // Bypass temporal lag while frozen so brightness/contrast edits respond instantaneously
    this.analysisMaterial.uniforms.uResetTemporal.value =
      this.needsTemporalReset || params.freeze ? 1.0 : 0.0;

    renderer.setRenderTarget(writeTarget);
    renderer.render(this.analysisScene, this.quadCamera);
    renderer.setRenderTarget(prevTarget);

    this.activeIndex = writeIndex;
    this.needsTemporalReset = false;

    return {
      texture: writeTarget.texture,
      elevationMode: 'luminance',
      width: ANALYSIS_WIDTH,
      height: ANALYSIS_HEIGHT,
      aspect: ANALYSIS_ASPECT,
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
}
