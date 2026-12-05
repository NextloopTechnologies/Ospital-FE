"use client";

import { useEffect, useState } from "react";
import Cookies from "js-cookie";
import { getProfileById } from "@/services/profile";

type Profile = { name?: string; profileUrl?: string; hospitalName?: string; address?: string } | null;

// The signed-in user for the shell: name and role come from the session, the photo and address from
// the profile API. Shared by the sidebar card and the tablet header avatar so the profile is fetched once.
export function useCurrentUser() {
  const [userName, setUserName] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<any>(null);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    setUserName(localStorage.getItem("userName"));
    setUserId(localStorage.getItem("userId"));
    setRole(Cookies.get("user_role") ?? null);
  }, []);

  // refetch after the edit modal closes so a new name or photo shows straight away
  useEffect(() => {
    if (!userId) return;
    getProfileById(userId)
      .then((res) => setProfileData([res.data]))
      .catch((err) => console.error("Failed to fetch profile:", err));
  }, [userId, editOpen]);

  const profile: Profile = profileData?.[0] ?? null;
  return {
    name: profile?.name || userName,
    role,
    photoUrl: profile?.profileUrl ?? null,
    profileData,
    editOpen,
    setEditOpen,
  };
}

export type CurrentUser = ReturnType<typeof useCurrentUser>;
