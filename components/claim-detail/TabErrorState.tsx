import { Button } from "@/components/ui/button";

/** The red box a tab shows when its data could not be loaded. `onRetry` reloads that tab's data only. */
export default function TabErrorState({ tabName, onRetry }: { tabName: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-critical bg-critical-bg p-4 text-critical-text">
      <h2 className="text-base font-bold">Couldn&apos;t load this tab</h2>
      <p className="mt-3 break-words text-sm">{`Something went wrong while opening ${tabName}. Your work is kept. Try again.`}</p>
      <Button type="button" variant="outline" onClick={onRetry} className="mt-3">
        Try again
      </Button>
    </div>
  );
}
