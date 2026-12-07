"use client";
import { useRef } from "react";
import { nextEnabledTab } from "@/lib/tabs";

type TabsProps = {
  labels: string[];
  activeTab: number;
  onTabChange: (index: number) => void;
  /** Indexes that cannot be selected; they are skipped by the arrow keys. */
  disabledTabs?: number[];
  ariaLabel?: string;
};

// Tab strip used by the claim workspace; scrolls sideways when the labels do not fit (tablet).
// Arrow keys, Home and End move between tabs; only the active tab is in the Tab order.
export const Tabs = ({ labels, activeTab, onTabChange, disabledTabs = [], ariaLabel = "Sections" }: TabsProps) => {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const next = nextEnabledTab(event.key, index, labels.length, disabledTabs);
    if (next === null) return;
    event.preventDefault();
    refs.current[next]?.focus();
    onTabChange(next);
  };

  return (
    <div className="flex overflow-x-auto border-b" role="tablist" aria-label={ariaLabel}>
      {labels.map((label, index) => {
        const disabled = disabledTabs.includes(index);
        const active = activeTab === index;
        return (
          <button
            key={index}
            ref={(node) => {
              refs.current[index] = node;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            aria-disabled={disabled || undefined}
            disabled={disabled}
            tabIndex={active ? 0 : -1}
            className={`focus-ring shrink-0 whitespace-nowrap px-4 py-2.5 text-sm font-semibold outline-none md:px-6 pointer-coarse:min-h-11 ${
              active
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-muted-foreground"
            }`}
            onClick={() => onTabChange(index)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
};
