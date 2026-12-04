"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import { getHospitals } from "@/services/hospitals";
import {
  ALL_HOSPITALS,
  HOSPITAL_STORAGE_KEY,
  canSwitchHospital,
  hospitalScopeParams,
  resolveSelectedHospital,
} from "@/lib/hospitalSelection";
import type { Hospital } from "@/types/hospital";

type HospitalContextValue = {
  hospitals: Hospital[];
  /** "" = all hospitals (or the user's own hospital when they cannot switch). */
  hospitalId: string;
  selectedHospital?: Hospital;
  setHospitalId: (id: string) => void;
  canSwitch: boolean;
  /** Query params to spread into list requests so data follows the selected hospital. */
  scopeParams: { hospitalUserId?: string };
  /** False until the saved selection has been read; screens wait for it before fetching. */
  ready: boolean;
};

const HospitalContext = createContext<HospitalContextValue | null>(null);

export function HospitalProvider({ children }: { children: React.ReactNode }) {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [hospitalId, setHospitalIdState] = useState(ALL_HOSPITALS);
  const [canSwitch, setCanSwitch] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const switchable = canSwitchHospital(Cookies.get("user_role"));
    setCanSwitch(switchable);
    if (switchable) {
      try {
        setHospitalIdState(localStorage.getItem(HOSPITAL_STORAGE_KEY) ?? ALL_HOSPITALS);
      } catch {
        /* storage unavailable: start on "all" */
      }
    }
    setReady(true);
    if (!switchable) return;
    let cancelled = false;
    getHospitals()
      .then((list) => {
        if (cancelled) return;
        setHospitals(list);
        setHospitalIdState((current) => resolveSelectedHospital(list, current));
      })
      .catch((err) => console.error("Failed to fetch hospitals:", err));
    return () => {
      cancelled = true;
    };
  }, []);

  const setHospitalId = useCallback((id: string) => {
    setHospitalIdState(id);
    try {
      localStorage.setItem(HOSPITAL_STORAGE_KEY, id);
    } catch {
      /* selection still applies for this session */
    }
  }, []);

  const value = useMemo<HospitalContextValue>(
    () => ({
      hospitals,
      hospitalId,
      selectedHospital: hospitals.find((h) => h.id === hospitalId),
      setHospitalId,
      canSwitch,
      scopeParams: hospitalScopeParams(hospitalId),
      ready,
    }),
    [hospitals, hospitalId, setHospitalId, canSwitch, ready]
  );

  return <HospitalContext.Provider value={value}>{children}</HospitalContext.Provider>;
}

/** Sends a paged list back to page 1 whenever the selected hospital changes. */
export function useResetPageOnHospitalChange(setPage: (page: number) => void) {
  const { hospitalId } = useHospital();
  useEffect(() => {
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hospitalId]);
}

export function useHospital() {
  const ctx = useContext(HospitalContext);
  if (!ctx) throw new Error("useHospital must be used inside the Claim Desk shell");
  return ctx;
}
