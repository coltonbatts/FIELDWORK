import { useFieldworkStore } from '@/stores/useFieldworkStore';

export function StatusBar() {
  const inputStatus = useFieldworkStore((s) => s.inputStatus);
  const frozen = useFieldworkStore((s) => s.topography.freeze);
  const composition = useFieldworkStore((s) => s.composition);
  const telemetry = useFieldworkStore((s) => s.telemetry);

  return (
    <footer className="fw-statusbar">
      <div className="fw-status-group tabular">
        <span className="fw-status-item">
          <span>INPUT</span>
          <span className="fw-status-strong">{inputStatus.label}</span>
          {frozen ? <span className="fw-status-accent">[FROZEN]</span> : null}
        </span>

        <span className="fw-status-item">
          <span>FORMAT</span>
          <span className="fw-status-strong">{composition.format.toUpperCase()}</span>
        </span>

        <span className="fw-status-item">
          <span>RENDER</span>
          <span className="fw-status-strong">
            {telemetry.renderWidth > 0
              ? `${telemetry.renderWidth}×${telemetry.renderHeight} @${telemetry.pixelRatio.toFixed(1)}X`
              : '—'}
          </span>
        </span>

        <span className="fw-status-item">
          <span>FRAME</span>
          <span className="fw-status-strong">
            {telemetry.frameTimeMs > 0 ? `${telemetry.frameTimeMs.toFixed(1)} MS` : '—'}
          </span>
        </span>

        <span className="fw-status-item">
          <span>SIGNAL</span>
          <span className="fw-status-strong">
            LUMINANCE ({telemetry.analysisQuality.toUpperCase()})
          </span>
        </span>
      </div>

      <div className="fw-status-group">
        <span className="fw-shortcuts-hint">
          SPACE FREEZE · D DARKROOM · [ ] PRESETS · H HIDE UI · S PNG
        </span>
        <span className="fw-status-item tabular">
          <span className="fw-status-strong">FIELDWORK v0.2.0</span>
        </span>
      </div>
    </footer>
  );
}
