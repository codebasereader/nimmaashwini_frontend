import { DATE_PRESETS } from "../lib/datePresets";

/** `onSelect(range, key)` gets { fromDate, toDate } and the preset's key. */
export default function DatePresetButtons({
  presets = DATE_PRESETS,
  activeKey,
  onSelect,
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {presets.map((preset) => (
        <button
          key={preset.key}
          type="button"
          onClick={() => onSelect(preset.getRange(), preset.key)}
          aria-pressed={activeKey === preset.key}
          className={`row-btn ${preset.tone} focus-ring px-3.5 py-2 ${
            activeKey === preset.key ? "row-btn-active" : ""
          }`}
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}
