import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
  type RefObject,
  type WheelEvent,
} from 'react';
import { DiagnosticsOverlay } from '@/components/DiagnosticsOverlay';
import { useFieldworkStore } from '@/stores/useFieldworkStore';
import { computeStageBounds } from '@/utils/composition';

interface ViewportProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  spaceStateRef: React.MutableRefObject<{ held: boolean; dragged: boolean }>;
  onStageResize: (width: number, height: number) => void;
  onDropImage: (file: File) => void;
}

export function Viewport({
  canvasRef,
  spaceStateRef,
  onStageResize,
  onDropImage,
}: ViewportProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [outerSize, setOuterSize] = useState({ width: 936, height: 832 });
  const [draggingFile, setDraggingFile] = useState(false);
  const [panning, setPanning] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);

  const panOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const cursorTimerRef = useRef<number | null>(null);

  const composition = useFieldworkStore((s) => s.composition);
  const guides = useFieldworkStore((s) => s.guides);
  const navigation = useFieldworkStore((s) => s.navigation);
  const setNavigation = useFieldworkStore((s) => s.setNavigation);
  const resetNavigation = useFieldworkStore((s) => s.resetNavigation);
  const toastMessage = useFieldworkStore((s) => s.toastMessage);
  const darkroomMode = useFieldworkStore((s) => s.darkroomMode);
  const backgroundColor = useFieldworkStore((s) => s.topography.backgroundColor);

  // Track outer viewport dimensions via ResizeObserver
  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;

    const updateSize = (width: number, height: number) => {
      if (width > 0 && height > 0) {
        setOuterSize({ width: Math.floor(width), height: Math.floor(height) });
      }
    };

    const rect = el.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateSize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stagePadding = darkroomMode ? 0 : composition.format === 'free' ? 0 : 28;
  const stage = computeStageBounds(composition, outerSize.width, outerSize.height, stagePadding);

  // Sync exact composition stage dimensions into WebGL engine
  useEffect(() => {
    onStageResize(stage.width, stage.height);
  }, [stage.width, stage.height, onStageResize]);

  // Auto-hide cursor after inactivity in Darkroom mode
  useEffect(() => {
    if (!darkroomMode) {
      setCursorHidden(false);
      if (cursorTimerRef.current !== null) {
        window.clearTimeout(cursorTimerRef.current);
        cursorTimerRef.current = null;
      }
      return;
    }

    const scheduleHide = () => {
      setCursorHidden(false);
      if (cursorTimerRef.current !== null) {
        window.clearTimeout(cursorTimerRef.current);
      }
      cursorTimerRef.current = window.setTimeout(() => {
        setCursorHidden(true);
      }, 1600);
    };

    scheduleHide();
    window.addEventListener('pointermove', scheduleHide);
    return () => {
      window.removeEventListener('pointermove', scheduleHide);
      if (cursorTimerRef.current !== null) {
        window.clearTimeout(cursorTimerRef.current);
        cursorTimerRef.current = null;
      }
    };
  }, [darkroomMode]);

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

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (darkroomMode) return;
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.08 : 1 / 1.08;
    const nextZoom = Math.min(4, Math.max(0.35, navigation.zoom * factor));
    setNavigation({ zoom: Number(nextZoom.toFixed(3)) });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (darkroomMode) return;

    const isMiddleButton = event.button === 1;
    const isSpacePan = event.button === 0 && spaceStateRef.current.held;

    if (isMiddleButton || isSpacePan) {
      event.preventDefault();
      if (isSpacePan) {
        spaceStateRef.current.dragged = true;
      }
      setPanning(true);
      panOriginRef.current = {
        x: event.clientX,
        y: event.clientY,
        panX: navigation.panX,
        panY: navigation.panY,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!panning || !panOriginRef.current) return;
    const dx = event.clientX - panOriginRef.current.x;
    const dy = event.clientY - panOriginRef.current.y;
    setNavigation({
      panX: Math.round(panOriginRef.current.panX + dx),
      panY: Math.round(panOriginRef.current.panY + dy),
    });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!panning) return;
    setPanning(false);
    panOriginRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const showGuides =
    !darkroomMode && (guides.thirds || guides.crosshair || guides.safeMargins);
  const isFramed = composition.format !== 'free';

  const stageTransform = darkroomMode
    ? undefined
    : `translate3d(${navigation.panX}px, ${navigation.panY}px, 0) scale(${navigation.zoom})`;

  return (
    <main
      ref={outerRef}
      className={`fw-viewport ${darkroomMode ? 'is-darkroom' : ''} ${
        cursorHidden ? 'fw-cursor-hidden' : ''
      } ${panning ? 'is-panning' : ''}`}
      style={{
        backgroundColor: darkroomMode
          ? '#000000'
          : isFramed
            ? '#080808'
            : backgroundColor,
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={() => {
        if (!darkroomMode) {
          resetNavigation();
        }
      }}
    >
      <div
        className={`fw-stage ${isFramed && !darkroomMode ? 'is-framed' : ''}`}
        style={{
          width: `${stage.width}px`,
          height: `${stage.height}px`,
          backgroundColor,
          transform: stageTransform,
        }}
      >
        <canvas
          ref={canvasRef}
          className="fw-viewport-canvas"
          aria-label="FIELDWORK rendering viewport"
        />

        {showGuides ? (
          <svg
            className="fw-guides-overlay"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {guides.thirds ? (
              <g className="fw-guide-line">
                <line x1="33.333" y1="0" x2="33.333" y2="100" />
                <line x1="66.667" y1="0" x2="66.667" y2="100" />
                <line x1="0" y1="33.333" x2="100" y2="33.333" />
                <line x1="0" y1="66.667" x2="100" y2="66.667" />
              </g>
            ) : null}
            {guides.safeMargins ? (
              <g className="fw-guide-safe">
                <rect x="5" y="5" width="90" height="90" fill="none" />
                <rect x="10" y="10" width="80" height="80" fill="none" strokeDasharray="1.5 1.5" />
              </g>
            ) : null}
            {guides.crosshair ? (
              <g className="fw-guide-crosshair">
                <line x1="47" y1="50" x2="53" y2="50" />
                <line x1="50" y1="47" x2="50" y2="53" />
              </g>
            ) : null}
          </svg>
        ) : null}
      </div>

      <DiagnosticsOverlay />

      {draggingFile ? (
        <div className="fw-drop-overlay" aria-hidden="true">
          <div className="fw-drop-label">DROP IMAGE TO LOAD AS INPUT</div>
        </div>
      ) : null}

      {toastMessage && !darkroomMode ? (
        <div className="fw-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      ) : null}
    </main>
  );
}
