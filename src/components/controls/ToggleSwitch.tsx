interface ToggleSwitchProps {
  label: string;
  checked: boolean;
  onLabel?: string;
  offLabel?: string;
  onChange: (checked: boolean) => void;
}

export function ToggleSwitch({
  label,
  checked,
  onLabel = 'ON',
  offLabel = 'OFF',
  onChange,
}: ToggleSwitchProps) {
  return (
    <div className="fw-toggle-row">
      <span className="fw-control-label">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`fw-toggle-btn ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className={`fw-lamp ${checked ? 'is-live' : ''}`} />
        <span>{checked ? onLabel : offLabel}</span>
      </button>
    </div>
  );
}
