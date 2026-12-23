const BAR_WIDTHS = ["w-[96%]", "w-[85%]", "w-[74%]", "w-[63%]", "w-[52%]", "w-[41%]", "w-[30%]", "w-[19%]", "w-[8%]"];

/** The skeleton a tab shows while its data loads. `label` is what a screen reader hears; the bars are hidden from it. */
export default function TabLoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="rounded-xl border bg-card px-4 py-6 shadow-card">
      <div aria-hidden="true" className="animate-pulse space-y-2.5 motion-reduce:animate-none">
        {BAR_WIDTHS.map((width) => (
          <div key={width} className={`h-3.5 rounded bg-muted ${width}`} />
        ))}
      </div>
    </div>
  );
}
