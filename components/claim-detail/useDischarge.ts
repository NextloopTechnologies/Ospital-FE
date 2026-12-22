"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { claimDischargeService, type ClaimDischargeService } from "@/services/claimDischarge";
import type { CheckKey, DischargeActor, DischargeData } from "@/types/claimDischarge";

export type DischargeStatus = "loading" | "ready" | "error";
export type DischargeAction = "attach" | "confirm" | "run" | "override" | "send";

/** What is being done right now, so only that button shows a spinner. */
export type DischargeBusy = { action: DischargeAction; key?: CheckKey } | null;
export type DischargeError = { action: DischargeAction; key?: CheckKey; message: string } | null;

const messageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/**
 * Loads the discharge and runs the actions on it through the service. Only one action runs at a time, so a double click
 * cannot send twice or run two uploads. When an action fails the data on screen stays as it was. `onChanged` is called
 * after a change that other tabs show (a paper added to Documents, the claim sent).
 */
export function useDischarge(claimId: string, options: { service?: ClaimDischargeService; actor?: DischargeActor | null; onChanged?: () => void } = {}) {
  const service = options.service ?? claimDischargeService;
  const [data, setData] = useState<DischargeData | null>(null);
  const [status, setStatus] = useState<DischargeStatus>("loading");
  const [busy, setBusy] = useState<DischargeBusy>(null);
  const [error, setError] = useState<DischargeError>(null);
  const busyRef = useRef(false);
  const onChangedRef = useRef(options.onChanged);
  onChangedRef.current = options.onChanged;
  const actorRef = useRef(options.actor ?? null);
  actorRef.current = options.actor ?? null;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    service
      .getDischarge(claimId, { signal: controller.signal })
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
  const run = useCallback(async (action: DischargeAction, key: CheckKey | undefined, fallback: string, work: () => Promise<DischargeData>): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy({ action, key });
    setError(null);
    try {
      setData(await work());
      if (action === "attach" || action === "send") onChangedRef.current?.();
      return true;
    } catch (e) {
      setError({ action, key, message: messageOf(e, fallback) });
      return false;
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }, []);

  const attachFile = useCallback((key: CheckKey, file: File) => run("attach", key, "The file could not be added.", () => service.attachFile(claimId, key, file)), [claimId, run, service]);
  const confirmCheck = useCallback((key: CheckKey) => run("confirm", key, "The check could not be confirmed.", () => service.confirmCheck(claimId, key)), [claimId, run, service]);
  const runChecks = useCallback(() => run("run", undefined, "The checks could not be run.", () => service.runChecks(claimId)), [claimId, run, service]);
  const send = useCallback(() => run("send", undefined, "The discharge could not be sent.", () => service.sendForFinalApproval(claimId)), [claimId, run, service]);
  const saveOverride = useCallback(
    (reason: string) =>
      run("override", undefined, "The override could not be saved.", async () => {
        const actor = actorRef.current;
        if (!actor) throw new Error("Sign in again to record an override.");
        return service.saveOverride(claimId, reason, actor);
      }),
    [claimId, run, service],
  );

  return { data, status, busy, error, clearError: () => setError(null), reload, attachFile, confirmCheck, runChecks, saveOverride, send };
}
