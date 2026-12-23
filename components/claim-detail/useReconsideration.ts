"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { claimReconsiderationService, type ClaimReconsiderationService } from "@/services/claimReconsideration";
import type { PreventableBy, ReconStep, ReconsiderationData, RejectionCause, ReviewActor } from "@/types/claimReconsideration";

export type ReconStatus = "loading" | "ready" | "error";
export type ReconActionName = "cause" | "save" | "advance" | "confirm" | "return" | "appeal" | "accept" | "writeoff";

/** What is being done right now, so only that button shows a spinner. */
export type ReconBusy = ReconActionName | null;
export type ReconError = { action: ReconActionName; message: string } | null;

const messageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/**
 * Loads the rejection and runs the actions on it through the service. Only one action runs at a time, so a double click
 * cannot send, confirm, accept or propose twice. `onChanged` is called after a change that other parts of the page show
 * (the claim is closed when the rejection is accepted).
 */
export function useReconsideration(claimId: string, options: { service?: ClaimReconsiderationService; actor?: ReviewActor | null; onChanged?: () => void } = {}) {
  const service = options.service ?? claimReconsiderationService;
  const [data, setData] = useState<ReconsiderationData | null>(null);
  const [status, setStatus] = useState<ReconStatus>("loading");
  const [busy, setBusy] = useState<ReconBusy>(null);
  const [error, setError] = useState<ReconError>(null);
  const busyRef = useRef(false);
  const onChangedRef = useRef(options.onChanged);
  onChangedRef.current = options.onChanged;
  const [attempt, setAttempt] = useState(0);
  const actorRef = useRef(options.actor ?? null);
  actorRef.current = options.actor ?? null;

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    service
      .getReconsideration(claimId, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setStatus("ready");
      })
      .catch((e) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) setStatus("error");
      });
    return () => controller.abort();
  }, [claimId, service, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  /** Runs one action. Returns true when it worked; on failure the data stays as it was and `error` says why. */
  const run = useCallback(async (action: ReconActionName, fallback: string, work: () => Promise<ReconsiderationData>): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(action);
    setError(null);
    try {
      setData(await work());
      if (action === "accept") onChangedRef.current?.();
      return true;
    } catch (e) {
      setError({ action, message: messageOf(e, fallback) });
      return false;
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }, []);

  const updateCause = useCallback(
    (cause: RejectionCause, preventableBy: PreventableBy | null) => run("cause", "The cause could not be saved.", () => service.updateCause(claimId, cause, preventableBy)),
    [claimId, run, service],
  );

  const saveLetter = useCallback(
    (letter: string, selectedDocumentIds: string[]) => run("save", "The letter could not be saved.", () => service.saveLetterDraft(claimId, letter, selectedDocumentIds)),
    [claimId, run, service],
  );

  /** Moves the request on. The letter and papers on screen are saved first, so the reviewer sees exactly what is shown. */
  const advance = useCallback(
    (fromStep: ReconStep, letter: string, selectedDocumentIds: string[], changed: boolean) =>
      run("advance", "The request could not be moved on.", async () => {
        if (changed) await service.saveLetterDraft(claimId, letter, selectedDocumentIds);
        return service.advanceReconsideration(claimId, fromStep);
      }),
    [claimId, run, service],
  );

  // the person is read when the button is pressed; without a signed-in person nothing is sent (the service would refuse it anyway)
  const confirmReview = useCallback(
    () =>
      run("confirm", "The medical review could not be saved.", () => {
        if (!actorRef.current) throw new Error("Sign in as the medical reviewer to approve this letter.");
        return service.confirmMedicalReview(claimId, actorRef.current);
      }),
    [claimId, run, service],
  );
  const returnReview = useCallback(
    (reason: string) =>
      run("return", "The letter could not be sent back.", () => {
        if (!actorRef.current) throw new Error("Sign in as the medical reviewer to send this letter back.");
        return service.returnMedicalReview(claimId, reason, actorRef.current);
      }),
    [claimId, run, service],
  );
  const startAppeal = useCallback(() => run("appeal", "The new appeal could not be started.", () => service.startNewAppeal(claimId)), [claimId, run, service]);
  const accept = useCallback(() => run("accept", "The rejection could not be recorded as accepted.", () => service.acceptRejection(claimId)), [claimId, run, service]);
  const proposeWriteOff = useCallback((reason: string) => run("writeoff", "The write-off could not be sent for approval.", () => service.proposeWriteOff(claimId, reason)), [claimId, run, service]);

  return { data, status, busy, error, clearError: () => setError(null), reload, updateCause, saveLetter, advance, confirmReview, returnReview, startAppeal, accept, proposeWriteOff };
}
