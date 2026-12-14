import { useState, type DragEvent, type RefObject } from 'react';
import { useFieldworkStore } from '@/stores/useFieldworkStore';

interface ViewportProps {
  containerRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onDropImage: (file: File) => void;
}

export function Viewport({ containerRef, canvasRef, onDropImage }: ViewportProps) {
  const [draggingFile, setDraggingFile] = useState(false);
  const toastMessage = useFieldworkStore((s) => s.toastMessage);
  const backgroundColor = useFieldworkStore((s) => s.topography.backgroundColor);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!draggingFile) {
      setDraggingFile(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setDraggingFile(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDraggingFile(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onDropImage(file);
    }
  };

  return (
    <main
      ref={containerRef}
      className="fw-viewport"
      style={{ backgroundColor }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <canvas
        ref={canvasRef}
        className="fw-viewport-canvas"
        aria-label="FIELDWORK rendering viewport"
        onPointerDown={() => {
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
        }}
      />

      {draggingFile ? (
        <div className="fw-drop-overlay" aria-hidden="true">
          <div className="fw-drop-label">DROP IMAGE TO LOAD AS INPUT</div>
        </div>
      ) : null}

      {toastMessage ? (
        <div className="fw-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      ) : null}
    </main>
  );
}
