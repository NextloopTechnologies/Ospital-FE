"use client";

import Cookies from "js-cookie";
import { ProfilePopover } from "@/components/ProfilePopover";
import { initialsOf, roleLabel } from "@/lib/userDisplay";
import type { CurrentUser } from "./useCurrentUser";

function Avatar({ user, size }: { user: CurrentUser; size: "sm" | "md" }) {
  const box = size === "md" ? "size-9 text-xs" : "size-8 text-[11px]";
  return user.photoUrl ? (
    <img src={user.photoUrl} alt="" className={`${box} shrink-0 rounded-full object-cover`} />
  ) : (
    <span
      className={`${box} flex shrink-0 items-center justify-center rounded-full bg-[#dff0f3] font-semibold text-[var(--brand-primary)]`}
    >
      {initialsOf(user.name)}
    </span>
  );
}

// "card": the user card at the bottom of the side nav. "avatar": a compact button for the header
// when the side nav is a drawer. Both open the same profile popover (which has Edit Profile).
export function UserMenu({ user, variant }: { user: CurrentUser; variant: "card" | "avatar" }) {
  const trigger =
    variant === "card" ? (
      <button
        type="button"
        aria-label="Open profile menu"
        className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left hover:bg-gray-50"
      >
        <Avatar user={user} size="md" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-gray-900">{user.name}</span>
          <span className="block truncate text-xs text-gray-500">{roleLabel(user.role)}</span>
        </span>
      </button>
    ) : (
      <button type="button" aria-label="Open profile menu" className="rounded-full p-0.5 hover:bg-gray-100">
        <Avatar user={user} size="sm" />
      </button>
    );

  return (
    <ProfilePopover
      trigger={trigger}
      userName={user.name ?? ""}
      loggedInUserName={user.name}
      setOpenEditProfile={user.setEditOpen}
      profileData={user.profileData}
      roles={(Cookies.get("user_role")?.split(",") || []) as any}
    />
  );
}
