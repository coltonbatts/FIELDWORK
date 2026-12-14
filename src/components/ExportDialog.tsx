import { useFieldworkStore } from '@/stores/useFieldworkStore';
import type { ExportResolutionPreset } from '@/types';
import { resolveCompositionAspect } from '@/utils/composition';
import { buildExportFilename, computeExportDimensions } from '@/utils/exportDimensions';

interface ExportDialogProps {
  maxTextureSize: number;
  onConfirmExport: () => void;
}

const PRESET_OPTIONS: readonly { id: ExportResolutionPreset; label: string }[] = [
  { id: 'viewport', label: 'CURRENT VIEWPORT' },
  { id: '1080p', label: '1080P' },
  { id: '2160p', label: '2160P (4K)' },
  { id: '4096-long', label: '4096PX LONG EDGE' },
  { id: 'custom', label: 'CUSTOM' },
];

export function ExportDialog({ maxTextureSize, onConfirmExport }: ExportDialogProps) {
  const open = useFieldworkStore((s) => s.exportDialogOpen);
  const setOpen = useFieldworkStore((s) => s.setExportDialogOpen);
  const exporting = useFieldworkStore((s) => s.exporting);
  const prefs = useFieldworkStore((s) => s.exportPrefs);
  const setPrefs = useFieldworkStore((s) => s.setExportPrefs);
  const composition = useFieldworkStore((s) => s.composition);
  const telemetry = useFieldworkStore((s) => s.telemetry);
  const activePreset = useFieldworkStore((s) => s.getActivePreset());

  if (!open) return null;

  const compAspect = resolveCompositionAspect(
    composition,
    Math.max(1, telemetry.renderWidth),
    Math.max(1, telemetry.renderHeight),
  );

  const resolved = computeExportDimensions({
    preset: prefs.preset,
    compositionAspect: compAspect,
    viewportRenderWidth: Math.max(64, telemetry.renderWidth || 1920),
    viewportRenderHeight: Math.max(64, telemetry.renderHeight || 1080),
    customWidth: prefs.customWidth,
    customHeight: prefs.customHeight,
    lockAspect: prefs.lockAspect,
    maxTextureSize,
  });

  const filenamePreview = buildExportFilename({
    generatorCode: '001',
    generatorName: 'TOPOGRAPHY',
    presetName: activePreset?.name ?? 'CUSTOM',
    sequence: 1,
  });

  const handleWidthChange = (raw: string) => {
    const val = Number.parseInt(raw, 10);
    if (!Number.isFinite(val)) return;
    const clamped = Math.max(64, Math.min(maxTextureSize, val));
    if (prefs.lockAspect) {
      setPrefs({
        customWidth: clamped,
        customHeight: Math.max(64, Math.round(clamped / compAspect)),
      });
    } else {
      setPrefs({ customWidth: clamped });
    }
  };

  const handleHeightChange = (raw: string) => {
    const val = Number.parseInt(raw, 10);
    if (!Number.isFinite(val)) return;
    const clamped = Math.max(64, Math.min(maxTextureSize, val));
    if (prefs.lockAspect) {
      setPrefs({
        customHeight: clamped,
        customWidth: Math.max(64, Math.round(clamped * compAspect)),
      });
    } else {
      setPrefs({ customHeight: clamped });
    }
  };

  return (
    <div
      className="fw-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Export PNG still"
      onClick={() => setOpen(false)}
    >
      <div className="fw-modal" onClick={(e) => e.stopPropagation()}>
        <div className="fw-panel-header">
          <span>EXPORT STILL — PNG</span>
          <button
            type="button"
            className="fw-icon-close"
            onClick={() => setOpen(false)}
            aria-label="Close export dialog"
          >
            ESC
          </button>
        </div>

        <div className="fw-modal-body">
          <div className="fw-section-title">OUTPUT RESOLUTION</div>
          <div className="fw-format-grid">
            {PRESET_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`fw-grid-btn ${prefs.preset === opt.id ? 'is-active' : ''}`}
                onClick={() => setPrefs({ preset: opt.id })}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {prefs.preset === 'custom' ? (
            <div className="fw-custom-dim-row">
              <label className="fw-inline-field">
                <span>WIDTH</span>
                <input
                  type="number"
                  className="fw-num-input tabular"
                  min={64}
                  max={maxTextureSize}
                  value={prefs.customWidth}
                  onChange={(e) => handleWidthChange(e.target.value)}
                />
              </label>
              <label className="fw-inline-field">
                <span>HEIGHT</span>
                <input
                  type="number"
                  className="fw-num-input tabular"
                  min={64}
                  max={maxTextureSize}
                  value={prefs.customHeight}
                  onChange={(e) => handleHeightChange(e.target.value)}
                />
              </label>
              <button
                type="button"
                className={`fw-toggle-btn ${prefs.lockAspect ? 'is-on' : ''}`}
                onClick={() => setPrefs({ lockAspect: !prefs.lockAspect })}
              >
                {prefs.lockAspect ? 'LOCKED' : 'FREE'}
              </button>
            </div>
          ) : null}

          <div className="fw-export-summary tabular">
            <div className="fw-signal-meta">
              <span className="fw-signal-key">DIMENSIONS</span>
              <span className="fw-signal-val">
                {resolved.width} × {resolved.height} PX
              </span>

              <span className="fw-signal-key">COMPOSITION</span>
              <span className="fw-signal-val">
                {composition.format.toUpperCase()} ({compAspect.toFixed(2)}:1)
              </span>

              <span className="fw-signal-key">GPU LIMIT</span>
              <span className="fw-signal-val">
                {maxTextureSize} × {maxTextureSize} PX
              </span>

              <span className="fw-signal-key">FILENAME</span>
              <span className="fw-signal-val" title={filenamePreview}>
                {filenamePreview}
              </span>
            </div>

            {resolved.clampedToGpuLimit ? (
              <div className="fw-export-warn">
                Requested resolution exceeded GPU limit and was clamped proportionally.
              </div>
            ) : null}

            <div className="fw-signal-note">
              Renders directly offscreen at target resolution with proportional line weight, sRGB
              accuracy, and zero UI or guides. Simulation time and temporal smoothing are paused
              during capture.
            </div>
          </div>
        </div>

        <div className="fw-modal-footer">
          <button
            type="button"
            className="fw-action-btn"
            onClick={() => setOpen(false)}
            disabled={exporting}
          >
            CANCEL
          </button>
          <button
            type="button"
            className="fw-action-btn is-accent"
            onClick={onConfirmExport}
            disabled={exporting}
          >
            {exporting ? 'RENDERING PNG...' : `EXPORT ${resolved.width}×${resolved.height} PNG`}
          </button>
        </div>
      </div>
    </div>
  );
}
