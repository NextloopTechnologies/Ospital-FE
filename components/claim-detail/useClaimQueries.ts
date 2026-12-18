"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { defaultQueryId } from "@/lib/claimQuery";
import { claimQueryService, type ClaimQueryService } from "@/services/claimQuery";
import type { ClaimQuery } from "@/types/claimQuery";

export type QueriesStatus = "loading" | "ready" | "error";
export type QueryAction = "attach" | "replace" | "remove" | "confirm" | "save" | "advance";

/** What is being done right now, so only that button shows a spinner. */
export type Busy = { action: QueryAction; itemId?: string } | null;
export type ActionError = { action: QueryAction; itemId?: string; message: string } | null;

const messageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/**
 * Loads the claim's queries and runs the actions on them through the service. Only one action runs at a time, so a
 * double click cannot attach, confirm or move the reply twice. `onChanged` is called after a change that other tabs
 * show (a file added to Documents, the open-query count).
 */
export function useClaimQueries(claimId: string, options: { service?: ClaimQueryService; onChanged?: () => void } = {}) {
  const service = options.service ?? claimQueryService;
  const [queries, setQueries] = useState<ClaimQuery[]>([]);
  const [status, setStatus] = useState<QueriesStatus>("loading");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<ActionError>(null);
  const busyRef = useRef(false);
  const onChangedRef = useRef(options.onChanged);
  onChangedRef.current = options.onChanged;
  const queriesRef = useRef<ClaimQuery[]>([]);
  queriesRef.current = queries;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    service
      .getQueries(claimId, { signal: controller.signal })
      .then((result) => {
        setQueries(result);
        setSelectedId((current) => (current && result.some((q) => q.id === current) ? current : defaultQueryId(result)));
        setStatus("ready");
      })
      .catch((e) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) setStatus("error");
      });
    return () => controller.abort();
  }, [claimId, service, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const selected = queries.find((q) => q.id === selectedId) ?? null;

  const select = useCallback((id: string) => {
    setSelectedId(id);
    setError(null);
  }, []);

  /** Runs one action. Returns true when it worked; on failure the query stays as it was and `error` says why. */
  const run = useCallback(
    async (action: QueryAction, itemId: string | undefined, fallback: string, work: () => Promise<ClaimQuery>): Promise<boolean> => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setBusy({ action, itemId });
      setError(null);
      try {
        const updated = await work();
        setQueries((current) => current.map((q) => (q.id === updated.id ? updated : q)));
        if (action !== "save") onChangedRef.current?.();
        return true;
      } catch (e) {
        setError({ action, itemId, message: messageOf(e, fallback) });
        return false;
      } finally {
        busyRef.current = false;
        setBusy(null);
      }
    },
    [],
  );

  const attachFile = useCallback(
    (itemId: string, file: File) => selected ? run("attach", itemId, "The file could not be attached.", () => service.attachFile(claimId, selected.id, itemId, file)) : Promise.resolve(false),
    [claimId, selected, run, service],
  );

  const replaceFile = useCallback(
    (itemId: string, file: File) => selected ? run("replace", itemId, "The file could not be replaced.", () => service.replaceFile(claimId, selected.id, itemId, file)) : Promise.resolve(false),
    [claimId, selected, run, service],
  );

  const removeFile = useCallback(
    (itemId: string) => selected ? run("remove", itemId, "The file could not be removed.", () => service.removeFile(claimId, selected.id, itemId)) : Promise.resolve(false),
    [claimId, selected, run, service],
  );

  const confirmItem = useCallback(
    (itemId: string) => selected ? run("confirm", itemId, "The item could not be confirmed.", () => service.confirmItem(claimId, selected.id, itemId)) : Promise.resolve(false),
    [claimId, selected, run, service],
  );

  const saveDraft = useCallback(
    (text: string) => selected ? run("save", undefined, "The draft could not be saved.", () => service.saveDraft(claimId, selected.id, text)) : Promise.resolve(false),
    [claimId, selected, run, service],
  );

  /** Moves the reply to its next step. Unsaved edits are saved first, so the reviewers see the text on screen. */
  const advance = useCallback(
    (text: string) =>
      selected
        ? run("advance", undefined, "The reply could not be moved on.", async () => {
            if (text !== selected.reply.draftText) await service.saveDraft(claimId, selected.id, text);
            return service.advanceReply(claimId, selected.id, selected.reply.currentStep);
          })
        : Promise.resolve(false),
    [claimId, selected, run, service],
  );

  return { queries, status, selected, select, busy, error, clearError: () => setError(null), reload, attachFile, replaceFile, removeFile, confirmItem, saveDraft, advance };
}
