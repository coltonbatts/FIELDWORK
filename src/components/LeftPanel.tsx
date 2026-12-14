import { GENERATOR_CATALOG } from '@/engine/generators/registry';
import { useFieldworkStore } from '@/stores/useFieldworkStore';

interface LeftPanelProps {
  onTriggerImageUpload: () => void;
  onReleaseWebcam: () => void;
}

export function LeftPanel({ onTriggerImageUpload, onReleaseWebcam }: LeftPanelProps) {
  const activeGenerator = useFieldworkStore((s) => s.activeGenerator);
  const setActiveGenerator = useFieldworkStore((s) => s.setActiveGenerator);
  const inputStatus = useFieldworkStore((s) => s.inputStatus);
  const frozen = useFieldworkStore((s) => s.topography.freeze);
  const clearInputError = useFieldworkStore((s) => s.clearInputError);

  return (
    <aside className="fw-left-panel" aria-label="Visual generators and signal status">
      <div className="fw-panel-header">
        <span>GENERATORS</span>
        <span className="tabular">01 / 05</span>
      </div>

      <div className="fw-panel-scroll">
        <div className="fw-gen-list" role="list">
          {GENERATOR_CATALOG.map((gen) => {
            const isImplemented = gen.status === 'implemented';
            const isActive = activeGenerator === gen.id;

            return (
              <button
                key={gen.id}
                type="button"
                role="listitem"
                disabled={!isImplemented}
                aria-current={isActive ? 'true' : undefined}
                className={`fw-gen-item ${isActive ? 'is-active' : ''} ${
                  !isImplemented ? 'is-disabled' : ''
                }`}
                onClick={() => {
                  if (isImplemented) {
                    setActiveGenerator(gen.id);
                  }
                }}
              >
                <div className="fw-gen-item-row">
                  <span className="fw-gen-item-title">
                    <span className="fw-gen-item-code tabular">{gen.code}</span>
                    <span>{gen.name}</span>
                  </span>
                  {!isImplemented ? (
                    <span className="fw-gen-item-tag">{gen.phase}</span>
                  ) : null}
                </div>
                <span className="fw-gen-item-desc">{gen.description}</span>
              </button>
            );
          })}
        </div>
      </div>

      <section className="fw-signal-block" aria-label="Active input signal">
        <div className="fw-signal-header">
          <span>SIGNAL CHAIN</span>
          <span
            className={`fw-lamp ${
              frozen ? 'is-frozen' : inputStatus.ready ? 'is-live' : ''
            }`}
            title={frozen ? 'Frozen' : inputStatus.ready ? 'Live signal' : 'Idle'}
          />
        </div>

        <div className="fw-signal-meta tabular">
          <span className="fw-signal-key">INPUT</span>
          <span className="fw-signal-val" title={inputStatus.detail}>
            {inputStatus.label}
          </span>

          <span className="fw-signal-key">SOURCE</span>
          <span className="fw-signal-val" title={inputStatus.detail}>
            {inputStatus.detail}
          </span>

          <span className="fw-signal-key">NATIVE</span>
          <span className="fw-signal-val">
            {inputStatus.width > 0 ? `${inputStatus.width}×${inputStatus.height}` : '—'}
          </span>

          <span className="fw-signal-key">ELEVATION</span>
          <span className="fw-signal-val">LUMINANCE (2D)</span>
        </div>

        <div className="fw-signal-note">
          Simulated elevation derived from Rec.709 luminance. Monocular depth estimation is scheduled for Phase 02.
        </div>

        {inputStatus.kind === 'image' ? (
          <button type="button" className="fw-full-btn" onClick={onTriggerImageUpload}>
            LOAD LOCAL IMAGE
          </button>
        ) : null}

        {inputStatus.kind === 'webcam' && inputStatus.ready ? (
          <button type="button" className="fw-full-btn" onClick={onReleaseWebcam}>
            RELEASE CAMERA
          </button>
        ) : null}

        {inputStatus.error ? (
          <div className="fw-signal-error" role="alert">
            <span>{inputStatus.error}</span>
            <button
              type="button"
              className="fw-signal-error-dismiss"
              onClick={clearInputError}
            >
              DISMISS
            </button>
          </div>
        ) : null}
      </section>
    </aside>
  );
}
