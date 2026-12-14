import { ComposeTab } from '@/components/ComposeTab';
import { ColorControl } from '@/components/controls/ColorControl';
import { PrecisionSlider } from '@/components/controls/PrecisionSlider';
import { ToggleSwitch } from '@/components/controls/ToggleSwitch';
import { PresetsTab } from '@/components/PresetsTab';
import {
  DEFAULT_TOPOGRAPHY_PARAMS,
  TOPOGRAPHY_GEOMETRY_SPECS,
  TOPOGRAPHY_SIGNAL_SPECS,
} from '@/presets/topographyPresets';
import { useFieldworkStore } from '@/stores/useFieldworkStore';
import { ANALYSIS_QUALITY_OPTIONS } from '@/utils/composition';

export type RightPanelTab = 'params' | 'compose' | 'presets';

interface RightPanelProps {
  activeTab: RightPanelTab;
  onSelectTab: (tab: RightPanelTab) => void;
  onReset: () => void;
  onNotify: (message: string) => void;
}

export function RightPanel({
  activeTab,
  onSelectTab,
  onReset,
  onNotify,
}: RightPanelProps) {
  const params = useFieldworkStore((s) => s.topography);
  const setParam = useFieldworkStore((s) => s.setTopographyParam);
  const analysisQuality = useFieldworkStore((s) => s.analysisQuality);
  const setAnalysisQuality = useFieldworkStore((s) => s.setAnalysisQuality);

  return (
    <aside className="fw-right-panel" aria-label="Generator parameters, composition, and presets">
      <div className="fw-panel-tabs" role="tablist" aria-label="Inspector sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'params'}
          className={`fw-panel-tab ${activeTab === 'params' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('params')}
        >
          PARAMS
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'compose'}
          className={`fw-panel-tab ${activeTab === 'compose' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('compose')}
        >
          COMPOSE
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'presets'}
          className={`fw-panel-tab ${activeTab === 'presets' ? 'is-active' : ''}`}
          onClick={() => onSelectTab('presets')}
        >
          PRESETS
        </button>
      </div>

      <div className="fw-panel-scroll">
        {activeTab === 'params' ? (
          <>
            <section className="fw-section" aria-label="Geometry controls">
              <div className="fw-section-title">GEOMETRY</div>
              {TOPOGRAPHY_GEOMETRY_SPECS.map((spec) => (
                <PrecisionSlider
                  key={spec.key}
                  id={`param-${spec.key}`}
                  label={spec.label}
                  value={params[spec.key]}
                  defaultValue={DEFAULT_TOPOGRAPHY_PARAMS[spec.key]}
                  min={spec.min}
                  max={spec.max}
                  step={spec.step}
                  decimals={spec.decimals}
                  unit={spec.unit}
                  onChange={(val) => setParam(spec.key, val)}
                />
              ))}
              <ToggleSwitch
                label="DEPTH OCCLUSION"
                checked={params.occlusion}
                onChange={(val) => setParam('occlusion', val)}
              />
            </section>

            <section className="fw-section" aria-label="Signal conditioning controls">
              <div className="fw-section-title">SIGNAL</div>
              <div className="fw-control-row">
                <div className="fw-control-header">
                  <span className="fw-control-label">ANALYSIS QUALITY</span>
                </div>
                <div className="fw-action-grid-4" role="group" aria-label="Analysis quality">
                  {ANALYSIS_QUALITY_OPTIONS.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      className={`fw-grid-btn ${analysisQuality === q.id ? 'is-active' : ''}`}
                      title={`${q.label} (${q.longEdge}px long edge)`}
                      onClick={() => {
                        setAnalysisQuality(q.id);
                        onNotify(`ANALYSIS QUALITY: ${q.label}`);
                      }}
                    >
                      {q.id === 'standard' ? 'STD' : q.label}
                    </button>
                  ))}
                </div>
              </div>

              {TOPOGRAPHY_SIGNAL_SPECS.map((spec) => (
                <PrecisionSlider
                  key={spec.key}
                  id={`param-${spec.key}`}
                  label={spec.label}
                  value={params[spec.key]}
                  defaultValue={DEFAULT_TOPOGRAPHY_PARAMS[spec.key]}
                  min={spec.min}
                  max={spec.max}
                  step={spec.step}
                  decimals={spec.decimals}
                  unit={spec.unit}
                  onChange={(val) => setParam(spec.key, val)}
                />
              ))}
              <ToggleSwitch
                label="INVERT SIGNAL"
                checked={params.invert}
                onChange={(val) => setParam('invert', val)}
              />
              <ToggleSwitch
                label="MIRROR INPUT"
                checked={params.mirror}
                onChange={(val) => setParam('mirror', val)}
              />
              <ToggleSwitch
                label="FREEZE FRAME"
                checked={params.freeze}
                onLabel="FROZEN"
                offLabel="LIVE"
                onChange={(val) => setParam('freeze', val)}
              />
            </section>

            <section className="fw-section" aria-label="Appearance controls">
              <div className="fw-section-title">APPEARANCE</div>
              <ColorControl
                label="BACKGROUND"
                value={params.backgroundColor}
                onChange={(hex) => setParam('backgroundColor', hex)}
              />
              <ColorControl
                label="FOREGROUND"
                value={params.foregroundColor}
                onChange={(hex) => setParam('foregroundColor', hex)}
              />
            </section>
          </>
        ) : null}

        {activeTab === 'compose' ? <ComposeTab /> : null}
        {activeTab === 'presets' ? <PresetsTab onNotify={onNotify} /> : null}
      </div>

      <div className="fw-panel-footer">
        <button
          type="button"
          className="fw-full-btn"
          onClick={onReset}
          title="Restore factory defaults (R)"
        >
          <span>RESET FACTORY</span>
          <span className="fw-readout-label">[R]</span>
        </button>
      </div>
    </aside>
  );
}
