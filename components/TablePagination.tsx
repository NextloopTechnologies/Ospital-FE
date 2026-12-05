import { showingRange } from "@/lib/userDisplay";

type Props = {
  page: number;
  /** number of pages */
  totalPages: number;
  setPage: (updater: any) => void;
  /** optional: when given, the left text reads "Showing 1–8 of N claims" */
  totalItems?: number;
  pageSize?: number;
  shown?: number;
  noun?: string;
};

// Back / 1 2 3 / Next with a "Showing a–b of N" note, shared by every list table.
export function TablePagination({ page, totalPages, setPage, totalItems, pageSize = 10, shown = 0, noun = "claims" }: Props) {
  const first = Math.max(1, Math.min(page - 2, totalPages - 4));
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs text-gray-600">
        {showingRange(page, pageSize, shown, totalItems ?? 0, noun) || `Page ${page} of ${totalPages}`}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => setPage((prev: number) => Math.max(prev - 1, 1))}
          disabled={page <= 1}
          className="rounded-md border bg-white px-3 py-1.5 text-sm disabled:opacity-50"
        >
          Back
        </button>
        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
          const n = first + i;
          return (
            <button
              key={n}
              onClick={() => setPage(n)}
              aria-current={n === page ? "page" : undefined}
              className={`size-8 rounded-md border text-sm ${n === page ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white" : "bg-white"}`}
            >
              {n}
            </button>
          );
        })}
        <button
          onClick={() => setPage((prev: number) => prev + 1)}
          disabled={page >= totalPages}
          className="rounded-md border bg-white px-3 py-1.5 text-sm disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </div>
  );
}
