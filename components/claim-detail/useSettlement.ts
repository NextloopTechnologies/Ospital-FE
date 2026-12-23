"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { claimSettlementService, type ClaimSettlementService } from "@/services/claimSettlement";
import type { PreventableBy } from "@/types/claimReconsideration";
import type { SettlementData } from "@/types/claimSettlement";

export type SettlementStatus = "loading" | "ready" | "error";
export type SettlementAction = "prevent" | "decide" | "close";

/** What is being done right now (and to which deduction), so only that control shows a spinner. */
export type SettlementBusy = { action: SettlementAction; deductionId?: string } | null;
export type SettlementError = { action: SettlementAction; deductionId?: string; message: string } | null;

const messageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/**
 * Loads the settlement and runs the actions on it through the service. Only one action runs at a time, so a double click
 * cannot close the claim twice. When an action fails the data on screen stays as it was. `onChanged` is called after the
 * claim is closed, because the header shows its status.
 */
export function useSettlement(claimId: string, options: { service?: ClaimSettlementService; onChanged?: () => void } = {}) {
  const service = options.service ?? claimSettlementService;
  const [data, setData] = useState<SettlementData | null>(null);
  const [status, setStatus] = useState<SettlementStatus>("loading");
  const [busy, setBusy] = useState<SettlementBusy>(null);
  const [error, setError] = useState<SettlementError>(null);
  const busyRef = useRef(false);
  const onChangedRef = useRef(options.onChanged);
  onChangedRef.current = options.onChanged;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    service
      .getSettlement(claimId, { signal: controller.signal })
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
  const run = useCallback(async (action: SettlementAction, deductionId: string | undefined, fallback: string, work: () => Promise<SettlementData>): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy({ action, deductionId });
    setError(null);
    try {
      setData(await work());
      if (action === "close") onChangedRef.current?.();
      return true;
    } catch (e) {
      setError({ action, deductionId, message: messageOf(e, fallback) });
      return false;
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }, []);

  const setPreventableBy = useCallback(
    (deductionId: string, value: PreventableBy) => run("prevent", deductionId, "The choice could not be saved.", () => service.setPreventableBy(claimId, deductionId, value)),
    [claimId, run, service],
  );
  const accept = useCallback((deductionId: string) => run("decide", deductionId, "The decision could not be saved.", () => service.acceptDeduction(claimId, deductionId)), [claimId, run, service]);
  const dispute = useCallback((deductionId: string) => run("decide", deductionId, "The decision could not be saved.", () => service.disputeDeduction(claimId, deductionId)), [claimId, run, service]);
  const change = useCallback((deductionId: string) => run("decide", deductionId, "The decision could not be changed.", () => service.changeDecision(claimId, deductionId)), [claimId, run, service]);
  const close = useCallback(() => run("close", undefined, "The claim could not be closed.", () => service.closeClaim(claimId)), [claimId, run, service]);

  return { data, status, busy, error, clearError: () => setError(null), reload, setPreventableBy, accept, dispute, change, close };
}
