// MOCK implementation of the comments and history service. Everything is kept in memory (gone on reload).
// Test ids: "scenario-error" fails to load, "scenario-empty" has no feed, "scenario-send-error" cannot post,
// "scenario-older-error" fails when loading earlier items, "scenario-live" receives a new comment on the first refresh.
import { buildDemoFeed } from "@/mocks/claimFeed";
import { FEED_PAGE_SIZE } from "@/lib/feed";
import type { ClaimFeedService, FeedServiceOptions } from "@/services/claimFeed";
import type { CommentFeedItem, FeedItem, FeedPage, NewComment } from "@/types/claimFeed";

const DELAY_MS = 400;
const store = new Map<string, FeedItem[]>();
const liveSent = new Set<string>();
let counter = 0;

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });

function feedOf(claimId: string): FeedItem[] {
  if (!store.has(claimId)) store.set(claimId, claimId.startsWith("scenario-empty") ? [] : buildDemoFeed());
  return store.get(claimId)!;
}

/** A page that ends just before index `end` (exclusive), with a cursor when older items remain. */
function pageEndingAt(items: FeedItem[], end: number, limit: number): FeedPage {
  const start = Math.max(0, end - limit);
  const page = items.slice(start, end);
  return { items: structuredClone(page), nextCursor: start > 0 ? items[start].id : null };
}

/** For tests and demos: adds an item to a claim's feed as if someone else posted it. */
export function pushMockFeedItem(claimId: string, item: FeedItem) {
  feedOf(claimId).push(item);
}

export const mockClaimFeedService: ClaimFeedService = {
  async getLatest(claimId, options?: FeedServiceOptions & { limit?: number }) {
    await wait(DELAY_MS, options?.signal);
    if (claimId.startsWith("scenario-error")) throw new Error("The feed service did not respond.");
    const items = feedOf(claimId);
    return pageEndingAt(items, items.length, options?.limit ?? FEED_PAGE_SIZE);
  },

  async getOlder(claimId, cursor, options?: FeedServiceOptions & { limit?: number }) {
    await wait(DELAY_MS, options?.signal);
    if (claimId.startsWith("scenario-older-error")) throw new Error("Earlier items could not be loaded.");
    const items = feedOf(claimId);
    const end = items.findIndex((item) => item.id === cursor);
    if (end === -1) throw new Error("Unknown cursor.");
    return pageEndingAt(items, end, options?.limit ?? FEED_PAGE_SIZE);
  },

  async getNewer(claimId, afterId, options?: FeedServiceOptions) {
    await wait(DELAY_MS / 2, options?.signal);
    const items = feedOf(claimId);
    if (claimId.startsWith("scenario-live") && !liveSent.has(claimId)) {
      liveSent.add(claimId);
      items.push({
        id: `live-${++counter}`,
        type: "comment",
        createdAt: new Date().toISOString(),
        sender: { name: "Asha Verma", role: "claims_team" },
        message: "New message from the claims team (sample update).",
        attachments: [],
        isCurrentUser: false,
      });
    }
    const index = afterId ? items.findIndex((item) => item.id === afterId) : -1;
    return structuredClone(items.slice(index + 1));
  },

  async addComment(claimId, comment: NewComment, options?: FeedServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    const message = comment.message.trim();
    if (!message && comment.attachments.length === 0) throw new Error("A comment needs text or a file.");
    if (claimId.startsWith("scenario-send-error")) throw new Error("The comment could not be saved.");
    const id = `new-${++counter}`;
    const saved: CommentFeedItem = {
      id,
      type: "comment",
      createdAt: new Date().toISOString(),
      sender: { name: "You", role: "hospital" },
      message,
      // the mock keeps a local link so the file can be previewed; the real API returns stored file links
      attachments: comment.attachments.map((file, i) => ({
        id: `${id}-f${i + 1}`,
        fileName: file.name,
        url: typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null,
      })),
      isCurrentUser: true,
    };
    feedOf(claimId).push(saved);
    return saved;
  },
};
