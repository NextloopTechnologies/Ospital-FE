"use client";

import { useEffect, useState } from "react";

export const CLOCK_TICK_MS = 60_000;

/** The current time, refreshed every minute, for countdowns that are worked out from a deadline in the data. */
export function useNow(tickMs: number = CLOCK_TICK_MS): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), tickMs);
    return () => clearInterval(timer);
  }, [tickMs]);
  return now;
}
