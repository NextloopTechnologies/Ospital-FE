"use client";

import { useCallback, useEffect, useState } from "react";
import { appointmentsService } from "@/services/appointments";
import type { Appointment, AppointmentFilters, DaySchedule, Doctor, WaitListEntry } from "@/types/appointments";

type LoadStatus = "loading" | "ready" | "error";

const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

/**
 * Loads `key`'s data and loads again whenever the key changes. While a new key loads, the last data stays on screen
 * (status "loading") so the table does not jump. `key` stands for every input the loader reads.
 */
export function useLoad<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    setStatus("loading");
    load(controller.signal)
      .then((result) => {
        setData(result);
        setStatus("ready");
      })
      .catch((e) => {
        if (!isAbort(e)) setStatus("error");
      });
    return () => controller.abort();
    // the loader is rebuilt every render; the key says when its inputs changed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { data, status, reload };
}

/** `value` once it has stopped changing for `ms`, so typing does not send a request per key. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** `version` goes up after every change, so each view loads again. */
export function useDoctors(date: string) {
  return useLoad<Doctor[]>(date, (signal) => appointmentsService.getDoctors(date, { signal }));
}

export function useDaySchedule(doctorId: string | null, date: string, version: number) {
  return useLoad<DaySchedule>(doctorId ? `${doctorId}|${date}|${version}` : null, (signal) =>
    appointmentsService.getDaySchedule(doctorId!, date, { signal }),
  );
}

/** Pass null filters while the list view is hidden, so nothing is fetched. */
export function useAppointmentList(filters: AppointmentFilters | null, version: number) {
  const key = filters ? `${filters.date}|${filters.doctorId}|${filters.status}|${filters.patient.trim()}|${version}` : null;
  return useLoad<Appointment[]>(key, (signal) => appointmentsService.listAppointments(filters!, { signal }));
}

export function useWaitList(doctorId: string | null, date: string, version: number) {
  return useLoad<WaitListEntry[]>(doctorId ? `${doctorId}|${date}|${version}` : null, (signal) =>
    appointmentsService.getWaitList(doctorId!, date, { signal }),
  );
}

/** Calls `onExpire` when the first open offer runs out, so the page can load who is offered the slot next. */
export function useOfferExpiry(entries: WaitListEntry[] | null, onExpire: () => void) {
  useEffect(() => {
    const ends = (entries ?? []).flatMap((w) => (w.offerExpiresAt ? Date.parse(w.offerExpiresAt) : []));
    if (ends.length === 0) return;
    // at least a second, so a server clock running behind cannot cause a burst of reloads
    const timer = setTimeout(onExpire, Math.max(1000, Math.min(...ends) - Date.now()));
    return () => clearTimeout(timer);
  }, [entries, onExpire]);
}

export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;
