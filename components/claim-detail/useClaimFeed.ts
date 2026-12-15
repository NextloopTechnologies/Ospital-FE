"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FEED_PAGE_SIZE, FEED_POLL_MS, mergeFeed, sortFeed } from "@/lib/feed";
import { claimFeedService, type ClaimFeedService } from "@/services/claimFeed";
import type { FeedItem, NewComment } from "@/types/claimFeed";

export type FeedStatus = "loading" | "ready" | "error";
export type OlderStatus = "idle" | "loading" | "error";

/** Why the list changed, so the screen knows how to scroll. `seq` makes two of the same kind distinguishable. */
export type FeedChange = { kind: "initial" | "older" | "own" | "live"; seq: number };

const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

export function useClaimFeed(claimId: string, service: ClaimFeedService = claimFeedService) {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [status, setStatus] = useState<FeedStatus>("loading");
  const [olderStatus, setOlderStatus] = useState<OlderStatus>("idle");
  const [cursor, setCursor] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [change, setChange] = useState<FeedChange>({ kind: "initial", seq: 0 });

  const sendingRef = useRef(false);
  const olderRef = useRef(false);
  const itemsRef = useRef<FeedItem[]>([]);
  itemsRef.current = items;
  const cursorRef = useRef<string | null>(null);
  cursorRef.current = cursor;
  const seq = useRef(0);
  const mark = (kind: FeedChange["kind"]) => setChange({ kind, seq: ++seq.current });

  // ── first page ──
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setItems([]);
    setCursor(null);
    setOlderStatus("idle");
    olderRef.current = false;
    service
      .getLatest(claimId, { signal: controller.signal, limit: FEED_PAGE_SIZE })
      .then((page) => {
        setItems(sortFeed(page.items));
        setCursor(page.nextCursor);
        mark("initial");
        setStatus("ready");
      })
      .catch((error) => {
        if (!isAbort(error)) setStatus("error");
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claimId, service, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  // ── older items (when the user scrolls to the top) ──
  const olderController = useRef<AbortController | null>(null);
  useEffect(() => () => olderController.current?.abort(), []);

  const loadOlder = useCallback(async () => {
    const at = cursorRef.current;
    if (!at || olderRef.current) return;
    olderRef.current = true;
    setOlderStatus("loading");
    const controller = new AbortController();
    olderController.current = controller;
    try {
      const page = await service.getOlder(claimId, at, { signal: controller.signal, limit: FEED_PAGE_SIZE });
      setItems((current) => mergeFeed(current, page.items));
      setCursor(page.nextCursor);
      mark("older");
      setOlderStatus("idle");
    } catch (error) {
      if (!isAbort(error)) setOlderStatus("error");
    } finally {
      olderRef.current = false;
    }
  }, [claimId, service]);

  // ── new items from other people, without a page refresh ──
  useEffect(() => {
    if (status !== "ready") return;
    const controller = new AbortController();
    const timer = setInterval(async () => {
      if (sendingRef.current || olderRef.current) return;
      const last = itemsRef.current.at(-1)?.id ?? null;
      try {
        const fresh = await service.getNewer(claimId, last, { signal: controller.signal });
        const known = new Set(itemsRef.current.map((item) => item.id));
        const added = fresh.filter((item) => !known.has(item.id));
        if (added.length > 0) {
          setItems((current) => mergeFeed(current, added));
          mark("live");
        }
      } catch {
        // a failed refresh is not shown; the next one tries again
      }
    }, FEED_POLL_MS);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [claimId, service, status]);

  // ── add a comment ──
  /** Saves the comment. Returns true when it was saved (the caller then clears its box); false keeps everything for a retry. */
  const send = useCallback(
    async (comment: NewComment): Promise<boolean> => {
      if (sendingRef.current) return false; // a comment is already being sent
      sendingRef.current = true;
      setSending(true);
      try {
        const saved = await service.addComment(claimId, comment);
        setItems((current) => mergeFeed(current, [saved]));
        mark("own");
        return true;
      } catch {
        return false;
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [claimId, service],
  );

  return { items, status, olderStatus, hasMore: cursor !== null, change, sending, reload, loadOlder, send };
}
