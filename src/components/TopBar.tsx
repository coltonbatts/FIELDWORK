import { useFieldworkStore } from '@/stores/useFieldworkStore';
import type { InputSourceKind } from '@/types';

interface TopBarProps {
  onSelectInput: (kind: InputSourceKind) => void;
  onTriggerImageUpload: () => void;
  onToggleFullscreen: () => void;
  onOpenExport: () => void;
  onOpenPresets: () => void;
}

export function TopBar({
  onSelectInput,
  onTriggerImageUpload,
  onToggleFullscreen,
  onOpenExport,
  onOpenPresets,
}: TopBarProps) {
  const inputKind = useFieldworkStore((s) => s.inputKind);
  const inputActivating = useFieldworkStore((s) => s.inputActivating);
  const frozen = useFieldworkStore((s) => s.topography.freeze);
  const toggleFreeze = useFieldworkStore((s) => s.toggleFreeze);
  const toggleDarkroom = useFieldworkStore((s) => s.toggleDarkroomMode);
  const isFullscreen = useFieldworkStore((s) => s.isFullscreen);
  const telemetry = useFieldworkStore((s) => s.telemetry);
  const activePreset = useFieldworkStore((s) => s.getActivePreset());
  const presetDirty = useFieldworkStore((s) => s.presetDirty);

  const handleImageClick = () => {
    if (inputKind === 'image') {
      onTriggerImageUpload();
    } else {
      onSelectInput('image');
    }
  };

  return (
    <header className="fw-topbar">
      <div className="fw-topbar-group">
        <div className="fw-brand">
          <span className="fw-brand-mark" aria-hidden="true" />
          <span>FIELDWORK</span>
        </div>

        <span className="fw-divider-v" aria-hidden="true" />

        <div className="fw-active-gen">
          <span className="fw-active-gen-code tabular">001</span>
          <span className="fw-active-gen-name">TOPOGRAPHY</span>
        </div>

        <button
          type="button"
          className="fw-preset-pill"
          onClick={onOpenPresets}
          title="Open presets ([ / ] to cycle)"
        >
          <span>{activePreset ? activePreset.name : 'CUSTOM'}</span>
          {presetDirty ? <span className="fw-preset-dirty">*</span> : null}
        </button>

        <span className="fw-divider-v" aria-hidden="true" />

        <div className="fw-segmented" role="group" aria-label="Input source">
          <button
            type="button"
            className={`fw-segmented-btn ${inputKind === 'procedural' ? 'is-active' : ''}`}
            disabled={inputActivating}
            onClick={() => onSelectInput('procedural')}
          >
            PROCEDURAL
          </button>
          <button
            type="button"
            className={`fw-segmented-btn ${inputKind === 'webcam' ? 'is-active' : ''}`}
            disabled={inputActivating}
            onClick={() => onSelectInput('webcam')}
          >
            WEBCAM
          </button>
          <button
            type="button"
            className={`fw-segmented-btn ${inputKind === 'image' ? 'is-active' : ''}`}
            disabled={inputActivating}
            onClick={handleImageClick}
          >
            IMAGE
          </button>
        </div>
      </div>

      <div className="fw-topbar-group">
        <div className="fw-readout fw-topbar-res tabular">
          <span className="fw-readout-label">RES</span>
          <span className="fw-readout-value">
            {telemetry.renderWidth > 0
              ? `${telemetry.renderWidth}×${telemetry.renderHeight}`
              : '—'}
          </span>
        </div>

        <span className="fw-divider-v fw-topbar-res" aria-hidden="true" />

        <div className="fw-readout tabular">
          <span className="fw-readout-label">FPS</span>
          <span className="fw-readout-value">
            {telemetry.fps > 0 ? telemetry.fps.toFixed(1) : '—'}
          </span>
        </div>

        <span className="fw-divider-v" aria-hidden="true" />

        <button
          type="button"
          className={`fw-action-btn ${frozen ? 'is-accent' : ''}`}
          onClick={toggleFreeze}
          title="Freeze / resume frame (Space)"
        >
          <span className={`fw-lamp ${frozen ? 'is-live' : 'is-frozen'}`} />
          <span>{frozen ? 'FROZEN' : 'FREEZE'}</span>
        </button>

        <button
          type="button"
          className="fw-action-btn"
          onClick={toggleDarkroom}
          title="Enter Darkroom mode (D)"
        >
          DARKROOM
        </button>

        <button
          type="button"
          className="fw-action-btn fw-topbar-res"
          onClick={onToggleFullscreen}
          title="Toggle fullscreen (F)"
        >
          {isFullscreen ? 'EXIT FULL' : 'FULLSCREEN'}
        </button>

        <button
          type="button"
          className="fw-action-btn is-primary"
          onClick={onOpenExport}
          title="Export PNG still (S for quick capture)"
        >
          EXPORT PNG
        </button>
      </div>
    </header>
  );
}
