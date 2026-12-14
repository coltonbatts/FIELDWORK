import * as THREE from 'three';
import type { InputSource, InputSourceStatus } from '@/types';

const ALLOWED_IMAGE_EXTENSIONS = /\.(png|jpe?g|webp|gif|avif|bmp|tiff?|svg)$/i;

/**
 * Local photograph input source.
 * Validates file type/size, decodes strictly in-browser, revokes object URLs
 * immediately, handles cancellation mid-decode, and disposes GPU textures cleanly.
 */
export class ImageInput implements InputSource {
  readonly kind = 'image' as const;
  readonly label = 'IMAGE';

  private texture: THREE.Texture | null = null;
  private fileName = 'NO FILE LOADED';
  private _sourceId = 'image:none';
  private width = 0;
  private height = 0;
  private ready = false;
  private disposed = false;
  private error: string | null = null;

  get sourceId(): string {
    return this._sourceId;
  }

  async activate(): Promise<void> {
    this.disposed = false;
  }

  async loadFile(file: File): Promise<void> {
    this.disposed = false;

    if (!file || file.size === 0) {
      this.error = 'Image file is empty.';
      throw new Error(this.error);
    }

    const hasImageMime = file.type.startsWith('image/');
    const hasImageExt = ALLOWED_IMAGE_EXTENSIONS.test(file.name);
    if (!hasImageMime && !hasImageExt) {
      this.error = `Unsupported file "${file.name}". Select a PNG, JPEG, WebP, or AVIF image.`;
      throw new Error(this.error);
    }

    const objectUrl = URL.createObjectURL(file);

    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = objectUrl;

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(`Unable to decode "${file.name}". File may be corrupted.`));
      });

      if (this.disposed) {
        throw new Error('Image load cancelled.');
      }

      if (!img.naturalWidth || !img.naturalHeight) {
        throw new Error(`Decoded image "${file.name}" has invalid dimensions.`);
      }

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
      this._sourceId = `image:${file.name}`;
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
      sourceId: this._sourceId,
      label: 'IMAGE',
      detail: this.error ? this.error : this.fileName,
      width: this.width,
      height: this.height,
      ready: this.ready,
      error: this.error,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.texture?.dispose();
    this.texture = null;
    this.width = 0;
    this.height = 0;
    this.ready = false;
    this.error = null;
    this.fileName = 'NO FILE LOADED';
    this._sourceId = 'image:none';
  }
}
