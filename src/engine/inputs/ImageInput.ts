import * as THREE from 'three';
import type { InputSource, InputSourceStatus } from '@/types';

/**
 * Local photograph input source.
 * Loads user-selected image files strictly in-browser with full GPU texture disposal.
 */
export class ImageInput implements InputSource {
  readonly kind = 'image' as const;
  readonly label = 'IMAGE';

  private texture: THREE.Texture | null = null;
  private fileName = 'NO FILE LOADED';
  private width = 0;
  private height = 0;
  private ready = false;
  private error: string | null = null;

  async activate(): Promise<void> {
    // Activation is a no-op if an image is already loaded; user loads via loadFile().
  }

  async loadFile(file: File): Promise<void> {
    if (!file.type.startsWith('image/')) {
      this.error = 'Unsupported file format. Select an image file.';
      throw new Error(this.error);
    }

    const objectUrl = URL.createObjectURL(file);

    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = objectUrl;

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to decode image file.'));
      });

      const nextTexture = new THREE.Texture(img);
      nextTexture.flipY = true;
      nextTexture.minFilter = THREE.LinearFilter;
      nextTexture.magFilter = THREE.LinearFilter;
      nextTexture.generateMipmaps = false;
      nextTexture.wrapS = THREE.ClampToEdgeWrapping;
      nextTexture.wrapT = THREE.ClampToEdgeWrapping;
      nextTexture.needsUpdate = true;

      // Release previous texture only after new texture is ready
      this.texture?.dispose();
      this.texture = nextTexture;
      this.width = img.naturalWidth;
      this.height = img.naturalHeight;
      this.fileName = file.name.toUpperCase();
      this.ready = true;
      this.error = null;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load local image.';
      this.error = msg;
      throw new Error(msg);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  update(): void {
    // Static image requires no per-frame upload
  }

  getTexture(): THREE.Texture | null {
    return this.ready ? this.texture : null;
  }

  getDimensions(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  getStatus(): InputSourceStatus {
    return {
      kind: 'image',
      label: 'IMAGE',
      detail: this.error ? this.error : this.fileName,
      width: this.width,
      height: this.height,
      ready: this.ready,
      error: this.error,
    };
  }

  dispose(): void {
    this.texture?.dispose();
    this.texture = null;
    this.width = 0;
    this.height = 0;
    this.ready = false;
    this.error = null;
    this.fileName = 'NO FILE LOADED';
  }
}
