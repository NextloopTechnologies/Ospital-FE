"use client";

import { useEffect, useState } from "react";
import Cookies from "js-cookie";
import type { DischargeActor } from "@/types/claimDischarge";

/** The signed-in person, read from the session the way the shell reads it: role from the cookie, name from storage. */
export function useSessionActor(): DischargeActor | null {
  const [actor, setActor] = useState<DischargeActor | null>(null);
  useEffect(() => {
    const role = Cookies.get("user_role") ?? null;
    const name = localStorage.getItem("userName");
    setActor(role || name ? { name: name || "Team lead", role } : null);
  }, []);
  return actor;
}
