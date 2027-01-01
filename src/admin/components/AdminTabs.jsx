const TONES = [
  "row-btn-blue",
  "row-btn-green",
  "row-btn-violet",
  "row-btn-amber",
  "row-btn-teal",
  "row-btn-orange",
];

/**
 * Simple pill-style tab switcher shared across admin report pages.
 * `tabs`: [{ id, label, tone }], where `tone` is an optional row-btn colour.
 */
export default function AdminTabs({ tabs = [], activeId, onChange, className = "" }) {
  return (
    <div
      role="tablist"
      className={`flex flex-wrap gap-2 border-b border-cream-300 pb-3 ${className}`}
    >
      {tabs.map((tab, index) => {
        const isActive = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`row-btn ${tab.tone || TONES[index % TONES.length]} focus-ring px-3.5 py-2 ${
              isActive ? "row-btn-active" : ""
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
