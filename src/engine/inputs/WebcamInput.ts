import * as THREE from 'three';
import type { InputSource, InputSourceStatus } from '@/types';

/**
 * Local webcam input source.
 * Requests camera permission ONLY when explicitly activated, keeps all frames
 * strictly local in GPU memory, and releases all MediaStreamTracks on dispose.
 */
export class WebcamInput implements InputSource {
  readonly kind = 'webcam' as const;
  readonly label = 'WEBCAM';

  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private texture: THREE.VideoTexture | null = null;
  private width = 0;
  private height = 0;
  private ready = false;
  private error: string | null = null;
  private deviceLabel = 'LIVE CAMERA';

  async activate(): Promise<void> {
    this.dispose();
    this.error = null;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.error = 'Camera API unavailable in this browser context.';
      throw new Error(this.error);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
        audio: false,
      });

      this.stream = stream;
      const track = stream.getVideoTracks()[0];
      if (track?.label) {
        this.deviceLabel = track.label.toUpperCase();
      }

      const video = document.createElement('video');
      video.playsInline = true;
      video.muted = true;
      video.autoplay = true;
      video.srcObject = stream;
      this.video = video;

      await new Promise<void>((resolve, reject) => {
        const onLoaded = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(new Error('Failed to initialize camera video stream.'));
        };
        const cleanup = () => {
          video.removeEventListener('loadedmetadata', onLoaded);
          video.removeEventListener('error', onError);
        };
        video.addEventListener('loadedmetadata', onLoaded, { once: true });
        video.addEventListener('error', onError, { once: true });
      });

      await video.play();

      this.width = video.videoWidth || 1280;
      this.height = video.videoHeight || 720;

      const texture = new THREE.VideoTexture(video);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      this.texture = texture;
      this.ready = true;
    } catch (err) {
      this.dispose();
      const message = this.formatMediaError(err);
      this.error = message;
      throw new Error(message);
    }
  }

  update(): void {
    if (this.texture && this.video && this.video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      this.texture.needsUpdate = true;
    }
  }

  getTexture(): THREE.Texture | null {
    return this.ready ? this.texture : null;
  }

  getDimensions(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  getStatus(): InputSourceStatus {
    return {
      kind: 'webcam',
      label: 'WEBCAM',
      detail: this.error ? this.error : this.ready ? this.deviceLabel : 'INACTIVE',
      width: this.width,
      height: this.height,
      ready: this.ready,
      error: this.error,
    };
  }

  dispose(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }

    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      this.video.removeAttribute('src');
      this.video.load();
      this.video = null;
    }

    if (this.texture) {
      this.texture.dispose();
      this.texture = null;
    }

    this.width = 0;
    this.height = 0;
    this.ready = false;
  }

  private formatMediaError(err: unknown): string {
    if (err instanceof DOMException) {
      switch (err.name) {
        case 'NotAllowedError':
        case 'PermissionDeniedError':
          return 'Camera permission denied by user or system.';
        case 'NotFoundError':
        case 'DevicesNotFoundError':
          return 'No camera device detected on this system.';
        case 'NotReadableError':
        case 'TrackStartError':
          return 'Camera is currently in use by another application.';
        default:
          return `Camera error: ${err.message || err.name}`;
      }
    }
    if (err instanceof Error) {
      return err.message;
    }
    return 'Unable to access local camera.';
  }
}
