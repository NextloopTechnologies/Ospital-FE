// Tab strip used by the claim workspace; scrolls sideways when the labels do not fit (tablet).
export const Tabs = ({ labels, activeTab, onTabChange }) => (
  <div className="flex border-b overflow-x-auto" role="tablist">
    {labels.map((label, index) => (
      <button
        key={index}
        role="tab"
        aria-selected={activeTab === index}
        className={`shrink-0 whitespace-nowrap py-2 px-4 md:px-6 text-sm font-medium ${
          activeTab === index
            ? "border-b-2 border-[var(--brand-primary)] text-[var(--brand-primary)]"
            : "text-gray-500 hover:text-[var(--brand-primary)]"
        }`}
        onClick={() => onTabChange(index)}
      >
        {label}
      </button>
    ))}
  </div>
);
