import { useFieldworkStore } from '@/stores/useFieldworkStore';

/**
 * Discreet developer diagnostics overlay (Shift+D).
 * Reports full multi-pass WebGL renderer statistics and explicitly labels
 * CPU frame interval separately from GPU execution time.
 */
export function DiagnosticsOverlay() {
  const open = useFieldworkStore((s) => s.diagnosticsOpen);
  const darkroom = useFieldworkStore((s) => s.darkroomMode);
  const t = useFieldworkStore((s) => s.telemetry);
  const composition = useFieldworkStore((s) => s.composition);

  if (!open || darkroom) {
    return null;
  }

  return (
    <aside className="fw-diagnostics tabular" aria-label="Developer diagnostics">
      <div className="fw-diagnostics-header">
        <span>DIAGNOSTICS</span>
        <span>SHIFT+D</span>
      </div>
      <div className="fw-diagnostics-grid">
        <span className="fw-diag-k">FPS (MEASURED)</span>
        <span className="fw-diag-v">{t.fps > 0 ? t.fps.toFixed(1) : '—'}</span>

        <span className="fw-diag-k">CPU FRAME INT.</span>
        <span className="fw-diag-v">
          {t.frameTimeMs > 0 ? `${t.frameTimeMs.toFixed(2)} MS` : '—'}
        </span>

        <span className="fw-diag-k">RENDER BUFFER</span>
        <span className="fw-diag-v">
          {t.renderWidth}×{t.renderHeight} (@{t.pixelRatio.toFixed(1)}X)
        </span>

        <span className="fw-diag-k">ANALYSIS BUF</span>
        <span className="fw-diag-v">
          {t.analysisWidth}×{t.analysisHeight} ({t.analysisQuality.toUpperCase()})
        </span>

        <span className="fw-diag-k">COMPOSITION</span>
        <span className="fw-diag-v">{composition.format.toUpperCase()}</span>

        <span className="fw-diag-k">INPUT</span>
        <span className="fw-diag-v">{t.activeInput}</span>

        <span className="fw-diag-k">GENERATOR</span>
        <span className="fw-diag-v">{t.activeGenerator}</span>

        <span className="fw-diag-k">ANALYSIS</span>
        <span className="fw-diag-v">{t.activeAnalysis.toUpperCase()}</span>

        <span className="fw-diag-k">DRAW CALLS</span>
        <span className="fw-diag-v">{t.drawCalls} (ALL PASSES)</span>

        <span className="fw-diag-k">TRIANGLES</span>
        <span className="fw-diag-v">{t.triangles.toLocaleString()}</span>

        <span className="fw-diag-k">GPU TEXTURES</span>
        <span className="fw-diag-v">{t.textures}</span>

        <span className="fw-diag-k">GPU GEOMETRIES</span>
        <span className="fw-diag-v">{t.geometries}</span>
      </div>
      <div className="fw-diagnostics-foot">
        CPU interval is rAF pacing, not GPU shader execution time.
      </div>
    </aside>
  );
}
