"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { claimDetailService as defaultService, type ClaimDetailService } from "@/services/claimDetail";
import type { ClaimDetail, ClaimDetailUpdate } from "@/types/claimDetail";

export type LoadState = "loading" | "error" | "ready";

/** Loads one claim through the service and exposes reload and update. The page never calls the service itself. */
export function useClaimDetail(claimId: string, service: ClaimDetailService = defaultService) {
  const [claim, setClaim] = useState<ClaimDetail | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [updating, setUpdating] = useState(false);
  const updatingRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState("loading");
    try {
      const result = await service.getClaimDetail(claimId, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setClaim(result);
      setState("ready");
    } catch (error: any) {
      if (error?.name === "AbortError" || controller.signal.aborted) return;
      setState("error");
    }
  }, [claimId, service]);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  /** Returns true when the update was saved. Ignored while another update is running. */
  const update = useCallback(
    async (change: ClaimDetailUpdate) => {
      if (updatingRef.current) return false;
      updatingRef.current = true;
      setUpdating(true);
      try {
        const result = await service.updateClaim(claimId, change);
        setClaim(result);
        return true;
      } catch {
        return false;
      } finally {
        updatingRef.current = false;
        setUpdating(false);
      }
    },
    [claimId, service],
  );

  return { claim, state, updating, reload: load, update };
}
