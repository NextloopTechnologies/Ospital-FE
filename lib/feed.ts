import { formatHistoryTime } from "@/lib/format";
import type { FeedItem } from "@/types/claimFeed";

export const FEED_PAGE_SIZE = 10;
/** How often the open tab checks for new items. */
export const FEED_POLL_MS = 30_000;

// ── Order and merging ──────────────────────────────────────────────────────

const timeOf = (item: FeedItem) => {
  const t = new Date(item.createdAt).getTime();
  return Number.isNaN(t) ? Infinity : t;
};

/** Oldest first. Items with the same time keep their order; items without a usable time go last. */
export function sortFeed(items: FeedItem[]): FeedItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => timeOf(a.item) - timeOf(b.item) || a.index - b.index)
    .map(({ item }) => item);
}

/** Adds `incoming` to `existing`. An item that is already there (same id) is replaced, never shown twice. */
export function mergeFeed(existing: FeedItem[], incoming: FeedItem[]): FeedItem[] {
  const byId = new Map(existing.map((item) => [item.id, item]));
  for (const item of incoming) byId.set(item.id, item);
  return sortFeed([...byId.values()]);
}

// ── Date and time separators ───────────────────────────────────────────────

/** A new time group starts after this much time with nothing in the feed. */
export const GROUP_GAP_MS = 60 * 60 * 1000;

export type FeedRow =
  | { kind: "separator"; key: string; date: string; time: string }
  | { kind: "item"; key: string; item: FeedItem };

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * Items in order with a date and time separator at the start of each group. The first item starts a group, so the
 * first day always shows its date (also when the whole claim happened in one day). After that, a group changes when
 * the day changes or when more than an hour has passed since the previous item.
 */
export function buildFeedRows(items: FeedItem[]): FeedRow[] {
  const rows: FeedRow[] = [];
  let previous: Date | null = null;
  for (const item of items) {
    const at = new Date(item.createdAt);
    const valid = !Number.isNaN(at.getTime());
    if (valid && (!previous || !sameDay(previous, at) || at.getTime() - previous.getTime() > GROUP_GAP_MS)) {
      const [date, ...time] = formatHistoryTime(item.createdAt).split(" ");
      rows.push({ kind: "separator", key: `sep-${item.id}`, date, time: time.join(" ") });
    }
    rows.push({ kind: "item", key: item.id, item });
    if (valid) previous = at;
  }
  return rows;
}

/** Time of day for a comment, e.g. "10:02 PM"; empty when the time is unusable. */
export function formatFeedTime(value: string): string {
  const [, ...time] = formatHistoryTime(value).split(" ");
  return time.length === 2 ? time.join(" ") : "";
}

/** "Hemant R. (HD)" -> "HR", "Asha Verma" -> "AV". */
export function initialsOf(name: string): string {
  const letters = name
    .replace(/\(.*?\)/g, "")
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, "")[0])
    .filter(Boolean);
  return (letters.length > 1 ? letters[0] + letters[1] : (letters[0] ?? "?")).toUpperCase();
}

// ── Scrolling ──────────────────────────────────────────────────────────────

export const NEAR_TOP_PX = 48;
export const NEAR_BOTTOM_PX = 96;

/** Ask for older items when the user is at the top of the feed. */
export const shouldLoadOlder = (o: { scrollTop: number; hasMore: boolean; loading: boolean }) =>
  o.hasMore && !o.loading && o.scrollTop <= NEAR_TOP_PX;

/** The loaded items do not fill the feed, so there is nothing to scroll: load older ones without waiting. */
export const needsMoreToFill = (o: { scrollHeight: number; clientHeight: number; hasMore: boolean; loading: boolean }) =>
  o.hasMore && !o.loading && o.scrollHeight <= o.clientHeight;

export const isNearBottom = (o: { scrollTop: number; clientHeight: number; scrollHeight: number }) =>
  o.scrollHeight - o.scrollTop - o.clientHeight <= NEAR_BOTTOM_PX;

/** Scroll position that keeps the same item in view after older items were added above it. */
export const anchoredScrollTop = (o: { prevScrollTop: number; prevScrollHeight: number; nextScrollHeight: number }) =>
  o.prevScrollTop + (o.nextScrollHeight - o.prevScrollHeight);
