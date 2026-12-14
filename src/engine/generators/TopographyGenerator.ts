import * as THREE from 'three';
import {
  TOPOGRAPHY_RIBBON_FRAGMENT,
  TOPOGRAPHY_RIBBON_VERTEX,
  TOPOGRAPHY_SKIRT_FRAGMENT,
  TOPOGRAPHY_SKIRT_VERTEX,
} from '@/shaders/topography.glsl';
import type {
  AnalysisSignalType,
  GeneratorInitContext,
  GeneratorRenderFrame,
  ParameterSpec,
  TopographyGeneratorParams,
  VisualGenerator,
} from '@/types';
import {
  clampTopographyGeneratorParams,
  DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS,
} from '@/utils/parameters';

const BASE_PLANE_WIDTH = 2.04;
const BASE_PLANE_HEIGHT = 1.36;
const BASE_PLANE_AREA = BASE_PLANE_WIDTH * BASE_PLANE_HEIGHT;

export const TOPOGRAPHY_PARAMETER_SPECS: readonly ParameterSpec<
  Extract<keyof TopographyGeneratorParams, string>
>[] = [
  { kind: 'number', key: 'lineCount', label: 'LINE COUNT', min: 16, max: 160, step: 1, decimals: 0 },
  {
    kind: 'number',
    key: 'lineThickness',
    label: 'LINE THICKNESS',
    min: 0.4,
    max: 4.0,
    step: 0.05,
    decimals: 2,
    unit: 'PX',
  },
  { kind: 'number', key: 'amplitude', label: 'DISPLACEMENT', min: 0.0, max: 1.0, step: 0.01, decimals: 2 },
  {
    kind: 'number',
    key: 'sampleResolution',
    label: 'HORIZONTAL RES',
    min: 48,
    max: 512,
    step: 8,
    decimals: 0,
    unit: 'PTS',
  },
  { kind: 'number', key: 'perspective', label: 'PERSPECTIVE', min: 0.0, max: 1.0, step: 0.01, decimals: 2 },
  { kind: 'boolean', key: 'occlusion', label: 'DEPTH OCCLUSION' },
  { kind: 'color', key: 'backgroundColor', label: 'BACKGROUND' },
  { kind: 'color', key: 'foregroundColor', label: 'FOREGROUND' },
];

/**
 * 001 — TOPOGRAPHY Visual Generator
 *
 * Implements the modular VisualGenerator<TopographyGeneratorParams> contract.
 * Renders displaced horizontal elevation lines via screen-space anti-aliased
 * ribbons with optional hardware Z-buffer hidden-line occlusion, supporting both
 * live viewport rendering and independent-resolution offscreen export.
 */
export class TopographyGenerator implements VisualGenerator<TopographyGeneratorParams> {
  readonly id = 'topography' as const;
  readonly code = '001';
  readonly name = 'TOPOGRAPHY';
  readonly description = 'Horizontal elevation lines displaced by live luminance.';
  readonly supportedSignals: readonly AnalysisSignalType[] = ['luminance', 'depth'];
  readonly defaults: Readonly<TopographyGeneratorParams> = DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS;
  readonly parameterSpecs = TOPOGRAPHY_PARAMETER_SPECS;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private params: TopographyGeneratorParams = { ...DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS };

  private ribbonGeometry: THREE.BufferGeometry | null = null;
  private skirtGeometry: THREE.BufferGeometry | null = null;
  private ribbonMaterial: THREE.ShaderMaterial;
  private skirtMaterial: THREE.ShaderMaterial;
  private ribbonMesh: THREE.Mesh;
  private skirtMesh: THREE.Mesh;

  private builtLineCount = -1;
  private builtSampleResolution = -1;
  private viewportWidth = 1280;
  private viewportHeight = 720;
  private pixelRatio = 1;
  private planeWidth = BASE_PLANE_WIDTH;
  private planeHeight = BASE_PLANE_HEIGHT;

  private bgColor = new THREE.Color(DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS.backgroundColor);
  private bgColorSrgbRaw = new THREE.Color();
  private fgColor = new THREE.Color(DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS.foregroundColor);

  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 16 / 9, 0.05, 100);
    this.updateBgColor(this.params.backgroundColor);

    const sharedUniforms = () => ({
      uElevationMap: { value: null as THREE.Texture | null },
      uAmplitude: { value: this.params.amplitude },
      uPerspective: { value: this.params.perspective },
      uPlaneWidth: { value: this.planeWidth },
      uPlaneHeight: { value: this.planeHeight },
      uLineCount: { value: this.params.lineCount },
      uSampleDu: { value: 1 / this.params.sampleResolution },
      uForceSrgb: { value: 0 },
    });

    this.skirtMaterial = new THREE.ShaderMaterial({
      vertexShader: TOPOGRAPHY_SKIRT_VERTEX,
      fragmentShader: TOPOGRAPHY_SKIRT_FRAGMENT,
      uniforms: {
        ...sharedUniforms(),
        uBackgroundColor: { value: this.bgColor.clone() },
      },
      depthTest: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });

    this.ribbonMaterial = new THREE.ShaderMaterial({
      vertexShader: TOPOGRAPHY_RIBBON_VERTEX,
      fragmentShader: TOPOGRAPHY_RIBBON_FRAGMENT,
      uniforms: {
        ...sharedUniforms(),
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uPixelRatio: { value: 1 },
        uLineThickness: { value: this.params.lineThickness },
        uForegroundColor: { value: this.fgColor.clone() },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.skirtMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.skirtMaterial);
    this.skirtMesh.frustumCulled = false;
    this.skirtMesh.renderOrder = 1;

    this.ribbonMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.ribbonMaterial);
    this.ribbonMesh.frustumCulled = false;
    this.ribbonMesh.renderOrder = 2;

    this.scene.add(this.skirtMesh);
    this.scene.add(this.ribbonMesh);
  }

  init(context: GeneratorInitContext): void {
    this.viewportWidth = Math.max(1, context.width);
    this.viewportHeight = Math.max(1, context.height);
    this.pixelRatio = Math.max(0.5, context.pixelRatio);
    this.rebuildGeometryIfNeeded();
    this.syncUniforms();
    this.updateCamera();
  }

  setParams(params: TopographyGeneratorParams): void {
    this.params = clampTopographyGeneratorParams(params);
    this.updateBgColor(this.params.backgroundColor);
    this.fgColor.set(this.params.foregroundColor);
    this.rebuildGeometryIfNeeded();
    this.syncUniforms();
    this.updateCamera();
  }

  getParams(): TopographyGeneratorParams {
    return { ...this.params };
  }

  reset(): void {
    this.setParams({ ...DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS });
  }

  serializeParams(): Record<string, unknown> {
    return { ...this.params };
  }

  deserializeParams(raw: Record<string, unknown>): TopographyGeneratorParams {
    return clampTopographyGeneratorParams(raw);
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
    this.pixelRatio = Math.max(0.5, pixelRatio);

    this.ribbonMaterial.uniforms.uResolution.value.set(
      this.viewportWidth * this.pixelRatio,
      this.viewportHeight * this.pixelRatio,
    );
    this.ribbonMaterial.uniforms.uPixelRatio.value = this.pixelRatio;
    this.updateCamera();
  }

  render(frame: GeneratorRenderFrame): void {
    const { renderer, target, analysis, composition, viewportWidth, viewportHeight, pixelRatio } =
      frame;

    // Adapt plate aspect to composition format while preserving exact Phase 01 baseline in `free` mode
    const nextPlane = this.computePlaneDimensions(composition.format, analysis.aspect);
    if (
      Math.abs(nextPlane.width - this.planeWidth) > 0.0005 ||
      Math.abs(nextPlane.height - this.planeHeight) > 0.0005
    ) {
      this.planeWidth = nextPlane.width;
      this.planeHeight = nextPlane.height;
      this.skirtMaterial.uniforms.uPlaneWidth.value = this.planeWidth;
      this.skirtMaterial.uniforms.uPlaneHeight.value = this.planeHeight;
      this.ribbonMaterial.uniforms.uPlaneWidth.value = this.planeWidth;
      this.ribbonMaterial.uniforms.uPlaneHeight.value = this.planeHeight;
      this.updateCamera();
    }

    const renderPxW = target ? target.width : viewportWidth * pixelRatio;
    const renderPxH = target ? target.height : viewportHeight * pixelRatio;

    if (
      viewportWidth !== this.viewportWidth ||
      viewportHeight !== this.viewportHeight ||
      pixelRatio !== this.pixelRatio
    ) {
      this.viewportWidth = Math.max(1, viewportWidth);
      this.viewportHeight = Math.max(1, viewportHeight);
      this.pixelRatio = Math.max(0.5, pixelRatio);
      this.updateCamera();
    }

    this.ribbonMaterial.uniforms.uResolution.value.set(renderPxW, renderPxH);
    this.ribbonMaterial.uniforms.uPixelRatio.value = pixelRatio;

    const forceSrgb = target !== null ? 1.0 : 0.0;
    this.skirtMaterial.uniforms.uForceSrgb.value = forceSrgb;
    this.ribbonMaterial.uniforms.uForceSrgb.value = forceSrgb;

    this.skirtMaterial.uniforms.uElevationMap.value = analysis.texture;
    this.ribbonMaterial.uniforms.uElevationMap.value = analysis.texture;

    this.skirtMesh.visible = this.params.occlusion;
    this.ribbonMaterial.depthTest = this.params.occlusion;

    renderer.setRenderTarget(target);
    renderer.setClearColor(target !== null ? this.bgColorSrgbRaw : this.bgColor, 1);
    renderer.clear(true, true, false);
    renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.ribbonGeometry?.dispose();
    this.skirtGeometry?.dispose();
    this.ribbonMesh.geometry.dispose();
    this.skirtMesh.geometry.dispose();
    this.ribbonMaterial.dispose();
    this.skirtMaterial.dispose();
    this.ribbonGeometry = null;
    this.skirtGeometry = null;
  }

  private computePlaneDimensions(
    format: GeneratorRenderFrame['composition']['format'],
    analysisAspect: number,
  ): { width: number; height: number } {
    if (format === 'free') {
      return { width: BASE_PLANE_WIDTH, height: BASE_PLANE_HEIGHT };
    }
    const clampedAspect = Math.min(3.5, Math.max(0.35, analysisAspect));
    const height = Math.sqrt(BASE_PLANE_AREA / clampedAspect);
    const width = height * clampedAspect;
    return { width, height };
  }

  private updateBgColor(hex: string): void {
    this.bgColor.set(hex);
    const cleaned = hex.replace('#', '');
    const r = Number.parseInt(cleaned.slice(0, 2), 16) / 255;
    const g = Number.parseInt(cleaned.slice(2, 4), 16) / 255;
    const b = Number.parseInt(cleaned.slice(4, 6), 16) / 255;
    // Store raw sRGB floats in Linear slot so offscreen RGBA8 clearColor matches sRGB output identically
    this.bgColorSrgbRaw.setRGB(r, g, b, THREE.LinearSRGBColorSpace);
  }

  private syncUniforms(): void {
    const sampleDu = 1 / Math.max(16, this.params.sampleResolution);

    for (const mat of [this.skirtMaterial, this.ribbonMaterial]) {
      mat.uniforms.uAmplitude.value = this.params.amplitude;
      mat.uniforms.uPerspective.value = this.params.perspective;
      mat.uniforms.uLineCount.value = this.params.lineCount;
      mat.uniforms.uSampleDu.value = sampleDu;
      mat.uniforms.uPlaneWidth.value = this.planeWidth;
      mat.uniforms.uPlaneHeight.value = this.planeHeight;
    }

    this.skirtMaterial.uniforms.uBackgroundColor.value.copy(this.bgColor);
    this.ribbonMaterial.uniforms.uForegroundColor.value.copy(this.fgColor);
    this.ribbonMaterial.uniforms.uLineThickness.value = this.params.lineThickness;
  }

  private updateCamera(): void {
    const aspect = this.viewportWidth / Math.max(1, this.viewportHeight);
    const p = this.params.perspective;
    const fov = THREE.MathUtils.lerp(18, 42, p);
    const tilt = p * 1.02;
    const heightFactor = this.planeHeight / BASE_PLANE_HEIGHT;

    this.camera.fov = fov;
    this.camera.aspect = aspect;

    // Fit tilted field plus elevation headroom cleanly inside viewport margins
    const projectedHeight = this.planeHeight * Math.cos(tilt) + 0.32 * heightFactor;
    const halfHeight = projectedHeight * 0.59;
    const halfWidth = this.planeWidth * 0.5 * 1.14;

    const vFovRad = THREE.MathUtils.degToRad(fov);
    const tanHalfV = Math.tan(vFovRad * 0.5);
    const tanHalfH = tanHalfV * aspect;

    const baseDist = Math.max(halfHeight / tanHalfV, halfWidth / tanHalfH);
    const frontHalfDepth = 0.5 * this.planeHeight * Math.sin(tilt);

    const pitch = p * 0.34;
    const camY = baseDist * Math.sin(pitch) + 0.04 * heightFactor;
    const camZ = baseDist * Math.cos(pitch) + frontHalfDepth * 0.72;
    const lookY = (-0.055 * p + 0.015) * heightFactor;

    this.camera.position.set(0, camY, camZ);
    this.camera.lookAt(0, lookY, 0);
    this.camera.updateProjectionMatrix();
  }

  private rebuildGeometryIfNeeded(): void {
    const lineCount = Math.max(2, Math.round(this.params.lineCount));
    const segments = Math.max(16, Math.round(this.params.sampleResolution));

    if (lineCount === this.builtLineCount && segments === this.builtSampleResolution) {
      return;
    }

    this.builtLineCount = lineCount;
    this.builtSampleResolution = segments;

    const cols = segments + 1;
    const vertsPerRow = cols * 2;
    const totalVerts = lineCount * vertsPerRow;
    const totalIndices = lineCount * segments * 6;

    const positions = new Float32Array(totalVerts * 3);
    const uvs = new Float32Array(totalVerts * 2);
    const lineVs = new Float32Array(totalVerts);
    const sides = new Float32Array(totalVerts);
    const isTops = new Float32Array(totalVerts);

    const indices =
      totalVerts > 65535 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

    let vIdx = 0;
    let iIdx = 0;

    for (let row = 0; row < lineCount; row++) {
      const lineV = lineCount > 1 ? row / (lineCount - 1) : 0.5;
      const rowVertOffset = row * vertsPerRow;

      for (let col = 0; col < cols; col++) {
        const u = col / segments;

        positions[vIdx * 3] = u - 0.5;
        positions[vIdx * 3 + 1] = 0.5 - lineV;
        positions[vIdx * 3 + 2] = 0;
        uvs[vIdx * 2] = u;
        uvs[vIdx * 2 + 1] = 0;
        lineVs[vIdx] = lineV;
        sides[vIdx] = -1;
        isTops[vIdx] = 0;
        vIdx++;

        positions[vIdx * 3] = u - 0.5;
        positions[vIdx * 3 + 1] = 0.5 - lineV;
        positions[vIdx * 3 + 2] = 0;
        uvs[vIdx * 2] = u;
        uvs[vIdx * 2 + 1] = 1;
        lineVs[vIdx] = lineV;
        sides[vIdx] = 1;
        isTops[vIdx] = 1;
        vIdx++;
      }

      for (let seg = 0; seg < segments; seg++) {
        const a = rowVertOffset + seg * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;

        indices[iIdx++] = a;
        indices[iIdx++] = c;
        indices[iIdx++] = b;

        indices[iIdx++] = b;
        indices[iIdx++] = c;
        indices[iIdx++] = d;
      }
    }

    const nextRibbonGeo = new THREE.BufferGeometry();
    nextRibbonGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    nextRibbonGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    nextRibbonGeo.setAttribute('aLineV', new THREE.BufferAttribute(lineVs, 1));
    nextRibbonGeo.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
    nextRibbonGeo.setIndex(new THREE.BufferAttribute(indices, 1));

    const nextSkirtGeo = new THREE.BufferGeometry();
    nextSkirtGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    nextSkirtGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    nextSkirtGeo.setAttribute('aLineV', new THREE.BufferAttribute(lineVs, 1));
    nextSkirtGeo.setAttribute('aIsTop', new THREE.BufferAttribute(isTops, 1));
    nextSkirtGeo.setIndex(new THREE.BufferAttribute(indices, 1));

    this.ribbonMesh.geometry.dispose();
    this.skirtMesh.geometry.dispose();

    this.ribbonGeometry = nextRibbonGeo;
    this.skirtGeometry = nextSkirtGeo;
    this.ribbonMesh.geometry = nextRibbonGeo;
    this.skirtMesh.geometry = nextSkirtGeo;
  }
}
