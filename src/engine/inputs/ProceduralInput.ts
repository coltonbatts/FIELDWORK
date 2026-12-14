import * as THREE from 'three';
import {
  FULLSCREEN_QUAD_VERTEX,
  PROCEDURAL_FIELD_FRAGMENT,
} from '@/shaders/proceduralField.glsl';
import type { InputSource, InputSourceStatus } from '@/types';

const FIELD_WIDTH = 512;
const FIELD_HEIGHT = 340;

/**
 * GPU-evaluated procedural harmonic terrain surface.
 * Provides an immediately photogenic, offline-capable test signal without
 * requiring camera permission.
 */
export class ProceduralInput implements InputSource {
  readonly kind = 'procedural' as const;
  readonly label = 'PROCEDURAL';

  private target: THREE.WebGLRenderTarget | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.OrthographicCamera | null = null;
  private material: THREE.ShaderMaterial | null = null;
  private geometry: THREE.PlaneGeometry | null = null;
  private ready = false;
  private simTime = 0;

  async activate(): Promise<void> {
    if (this.target) {
      this.ready = true;
      return;
    }

    this.target = new THREE.WebGLRenderTarget(FIELD_WIDTH, FIELD_HEIGHT, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    });
    this.target.texture.wrapS = THREE.ClampToEdgeWrapping;
    this.target.texture.wrapT = THREE.ClampToEdgeWrapping;

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.geometry = new THREE.PlaneGeometry(2, 2);
    this.material = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_QUAD_VERTEX,
      fragmentShader: PROCEDURAL_FIELD_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uAspect: { value: FIELD_WIDTH / FIELD_HEIGHT },
      },
      depthTest: false,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(this.geometry, this.material);
    this.scene.add(mesh);
    this.ready = true;
  }

  update(renderer: THREE.WebGLRenderer, dt: number): void {
    if (!this.ready || !this.target || !this.scene || !this.camera || !this.material) {
      return;
    }

    this.simTime += dt;
    this.material.uniforms.uTime.value = this.simTime;

    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(prevTarget);
  }

  getTexture(): THREE.Texture | null {
    return this.target ? this.target.texture : null;
  }

  getDimensions(): { width: number; height: number } {
    return { width: FIELD_WIDTH, height: FIELD_HEIGHT };
  }

  getStatus(): InputSourceStatus {
    return {
      kind: 'procedural',
      label: 'PROCEDURAL',
      detail: 'HARMONIC TERRAIN',
      width: FIELD_WIDTH,
      height: FIELD_HEIGHT,
      ready: this.ready,
      error: null,
    };
  }

  dispose(): void {
    this.geometry?.dispose();
    this.material?.dispose();
    this.target?.dispose();
    this.geometry = null;
    this.material = null;
    this.target = null;
    this.scene = null;
    this.camera = null;
    this.ready = false;
  }
}
