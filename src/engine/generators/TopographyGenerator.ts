import * as THREE from 'three';
import { DEFAULT_TOPOGRAPHY_PARAMS } from '@/presets/topographyPresets';
import {
  TOPOGRAPHY_RIBBON_FRAGMENT,
  TOPOGRAPHY_RIBBON_VERTEX,
  TOPOGRAPHY_SKIRT_FRAGMENT,
  TOPOGRAPHY_SKIRT_VERTEX,
} from '@/shaders/topography.glsl';
import type { RenderContext, TopographyParams, VisualGenerator } from '@/types';

const PLANE_WIDTH = 2.04;
const PLANE_HEIGHT = 1.36;

/**
 * 001 — TOPOGRAPHY Visual Generator
 *
 * Transforms a 2D elevation field into a stack of displaced horizontal survey
 * lines rendered via screen-space anti-aliased ribbons with optional hardware
 * Z-buffer hidden-line occlusion.
 */
export class TopographyGenerator implements VisualGenerator<TopographyParams> {
  readonly id = 'topography' as const;
  readonly code = '001';
  readonly name = 'TOPOGRAPHY';

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private params: TopographyParams = { ...DEFAULT_TOPOGRAPHY_PARAMS };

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

  private bgColor = new THREE.Color(DEFAULT_TOPOGRAPHY_PARAMS.backgroundColor);
  private fgColor = new THREE.Color(DEFAULT_TOPOGRAPHY_PARAMS.foregroundColor);

  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 16 / 9, 0.05, 100);

    const sharedUniforms = () => ({
      uElevationMap: { value: null as THREE.Texture | null },
      uAmplitude: { value: this.params.amplitude },
      uPerspective: { value: this.params.perspective },
      uPlaneWidth: { value: PLANE_WIDTH },
      uPlaneHeight: { value: PLANE_HEIGHT },
      uLineCount: { value: this.params.lineCount },
      uSampleDu: { value: 1 / this.params.sampleResolution },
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

  init(_renderer: THREE.WebGLRenderer, width: number, height: number): void {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
    this.rebuildGeometryIfNeeded();
    this.syncUniforms();
    this.updateCamera();
  }

  setParams(params: TopographyParams): void {
    this.params = { ...params };
    this.bgColor.set(this.params.backgroundColor);
    this.fgColor.set(this.params.foregroundColor);
    this.rebuildGeometryIfNeeded();
    this.syncUniforms();
    this.updateCamera();
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
    this.pixelRatio = Math.max(1, pixelRatio);

    this.ribbonMaterial.uniforms.uResolution.value.set(
      this.viewportWidth * this.pixelRatio,
      this.viewportHeight * this.pixelRatio,
    );
    this.ribbonMaterial.uniforms.uPixelRatio.value = this.pixelRatio;
    this.updateCamera();
  }

  render(context: RenderContext): void {
    const { renderer, analysis, viewportWidth, viewportHeight, pixelRatio } = context;

    if (
      viewportWidth !== this.viewportWidth ||
      viewportHeight !== this.viewportHeight ||
      pixelRatio !== this.pixelRatio
    ) {
      this.resize(viewportWidth, viewportHeight, pixelRatio);
    }

    this.skirtMaterial.uniforms.uElevationMap.value = analysis.texture;
    this.ribbonMaterial.uniforms.uElevationMap.value = analysis.texture;

    this.skirtMesh.visible = this.params.occlusion;
    this.ribbonMaterial.depthTest = this.params.occlusion;

    renderer.setRenderTarget(null);
    renderer.setClearColor(this.bgColor, 1);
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

  private syncUniforms(): void {
    const sampleDu = 1 / Math.max(16, this.params.sampleResolution);

    for (const mat of [this.skirtMaterial, this.ribbonMaterial]) {
      mat.uniforms.uAmplitude.value = this.params.amplitude;
      mat.uniforms.uPerspective.value = this.params.perspective;
      mat.uniforms.uLineCount.value = this.params.lineCount;
      mat.uniforms.uSampleDu.value = sampleDu;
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

    this.camera.fov = fov;
    this.camera.aspect = aspect;

    // Fit tilted field plus elevation headroom cleanly inside viewport margins
    const projectedHeight = PLANE_HEIGHT * Math.cos(tilt) + 0.32;
    const halfHeight = projectedHeight * 0.59;
    const halfWidth = PLANE_WIDTH * 0.5 * 1.14;

    const vFovRad = THREE.MathUtils.degToRad(fov);
    const tanHalfV = Math.tan(vFovRad * 0.5);
    const tanHalfH = tanHalfV * aspect;

    const baseDist = Math.max(halfHeight / tanHalfV, halfWidth / tanHalfH);
    const frontHalfDepth = 0.5 * PLANE_HEIGHT * Math.sin(tilt);

    const pitch = p * 0.34;
    const camY = baseDist * Math.sin(pitch) + 0.04;
    const camZ = baseDist * Math.cos(pitch) + frontHalfDepth * 0.72;
    const lookY = -0.055 * p + 0.015;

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

    // Shared attribute layouts for both ribbon and skirt geometries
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

        // Vertex 0: bottom / negative ribbon side
        positions[vIdx * 3] = u - 0.5;
        positions[vIdx * 3 + 1] = 0.5 - lineV;
        positions[vIdx * 3 + 2] = 0;
        uvs[vIdx * 2] = u;
        uvs[vIdx * 2 + 1] = 0;
        lineVs[vIdx] = lineV;
        sides[vIdx] = -1;
        isTops[vIdx] = 0;
        vIdx++;

        // Vertex 1: top / positive ribbon side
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

    // Build Ribbon Geometry
    const nextRibbonGeo = new THREE.BufferGeometry();
    nextRibbonGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    nextRibbonGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    nextRibbonGeo.setAttribute('aLineV', new THREE.BufferAttribute(lineVs, 1));
    nextRibbonGeo.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
    nextRibbonGeo.setIndex(new THREE.BufferAttribute(indices, 1));

    // Build Skirt Geometry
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
