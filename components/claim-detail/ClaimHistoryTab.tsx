"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import ImagePreview from "@/components/ImagePreview";
import { Button } from "@/components/ui/button";
import { FeedList } from "./ClaimFeedItems";
import CommentComposer from "./CommentComposer";
import { useClaimFeed } from "./useClaimFeed";
import { anchoredScrollTop, buildFeedRows, isNearBottom, needsMoreToFill, shouldLoadOlder } from "@/lib/feed";
import { fileOpenMode } from "@/lib/filePreview";
import type { ClaimFeedService } from "@/services/claimFeed";
import type { FeedAttachment } from "@/types/claimFeed";

export const EMPTY_FEED_MESSAGE = "No comments yet";

function FeedSkeleton() {
  return (
    <div role="status" aria-label="Loading comments" className="space-y-4 p-4 md:p-5">
      <div className="mx-auto h-8 w-full animate-pulse rounded-md bg-muted" />
      <div className="flex gap-2">
        <div className="size-8 shrink-0 animate-pulse rounded-full bg-muted" />
        <div className="h-12 w-3/5 animate-pulse rounded-2xl bg-muted" />
      </div>
      <div className="ml-auto h-10 w-2/5 animate-pulse rounded-2xl bg-muted" />
      <div className="mx-auto h-8 w-full animate-pulse rounded-md bg-muted" />
    </div>
  );
}

export default function ClaimHistoryTab({ claimId, service }: { claimId: string; service?: ClaimFeedService }) {
  const feed = useClaimFeed(claimId, service);
  const { items, status, olderStatus, hasMore, change, loadOlder } = feed;
  const rows = useMemo(() => buildFeedRows(items), [items]);

  const scroller = useRef<HTMLDivElement>(null);
  /** scroll position when older items were asked for, so the same item stays in view when they are added above it */
  const anchor = useRef<{ top: number; height: number } | null>(null);
  const nearBottom = useRef(true);
  const [hasUnseen, setHasUnseen] = useState(false);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);

  const requestOlder = useCallback(() => {
    const el = scroller.current;
    if (el) anchor.current = { top: el.scrollTop, height: el.scrollHeight };
    void loadOlder();
  }, [loadOlder]);

  // scroll after the list changes, before the browser paints
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || status !== "ready") return;
    if (change.kind === "initial" || change.kind === "own") {
      el.scrollTop = el.scrollHeight; // newest item
      setHasUnseen(false);
    } else if (change.kind === "older" && anchor.current) {
      const { top, height } = anchor.current;
      anchor.current = null;
      // a feed that was too short to scroll (earlier items fetched to fill the card) keeps showing the newest item;
      // otherwise the item the user was looking at stays where it was
      el.scrollTop = height <= el.clientHeight ? el.scrollHeight : anchoredScrollTop({ prevScrollTop: top, prevScrollHeight: height, nextScrollHeight: el.scrollHeight });
    } else if (change.kind === "live") {
      if (nearBottom.current) el.scrollTop = el.scrollHeight;
      else setHasUnseen(true); // the user is reading older items: do not move them
    }
  }, [change, status]);

  // a short feed that does not fill the card cannot be scrolled, so fetch earlier items without waiting for a scroll
  useEffect(() => {
    const el = scroller.current;
    if (!el || status !== "ready" || olderStatus !== "idle") return;
    if (needsMoreToFill({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight, hasMore, loading: false })) requestOlder();
  }, [items, status, olderStatus, hasMore, requestOlder]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    nearBottom.current = isNearBottom(el);
    if (nearBottom.current) setHasUnseen(false);
    if (olderStatus === "idle" && shouldLoadOlder({ scrollTop: el.scrollTop, hasMore, loading: false })) requestOlder();
  };

  const openAttachment = (attachment: FeedAttachment) => {
    const mode = fileOpenMode(attachment);
    if (mode === "image") setPreview({ url: attachment.url as string, name: attachment.fileName });
    else if (mode === "tab") window.open(attachment.url as string, "_blank", "noopener");
    else toast.info("This is a sample file. It opens once the Claim API provides file links.");
  };

  const scrollToNewest = () => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setHasUnseen(false);
  };

  return (
    <section aria-label="Comments and history" className="relative flex h-[min(70vh,44rem)] min-h-[24rem] flex-col overflow-hidden rounded-xl border bg-card shadow-card">
      <div ref={scroller} onScroll={onScroll} tabIndex={0} aria-label="Comments and history feed" className="focus-ring min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 outline-none md:p-5">
        {status === "loading" && <FeedSkeleton />}

        {status === "error" && (
          <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
            <AlertCircle className="size-6 text-critical-text" aria-hidden="true" />
            <p className="text-sm font-semibold text-critical-text">We could not load the comments.</p>
            <p className="text-xs text-critical-text">Check your connection and try again.</p>
            <Button variant="outline" onClick={feed.reload}>
              Try again
            </Button>
          </div>
        )}

        {status === "ready" && (
          <>
            {olderStatus === "loading" && (
              <p role="status" className="mb-3 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Loading earlier comments...
              </p>
            )}
            {olderStatus === "error" && (
              <div role="alert" className="mb-3 flex items-center justify-center gap-2 text-xs text-critical-text">
                Earlier comments could not be loaded.
                <button type="button" onClick={requestOlder} className="focus-ring rounded font-semibold underline outline-none">
                  Try again
                </button>
              </div>
            )}

            {rows.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">{EMPTY_FEED_MESSAGE}</p>
            ) : (
              <FeedList rows={rows} onOpenAttachment={openAttachment} />
            )}
          </>
        )}
      </div>

      {hasUnseen && (
        <Button type="button" size="sm" onClick={scrollToNewest} className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded-full shadow-card">
          <ArrowDown aria-hidden="true" />
          New comments
        </Button>
      )}

      <CommentComposer claimId={claimId} sending={feed.sending} onSend={feed.send} />

      <ImagePreview open={!!preview} onClose={() => setPreview(null)} file={preview?.url} documentName={preview?.name} />
    </section>
  );
}
