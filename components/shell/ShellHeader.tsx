"use client";

import { LogOut, Menu } from "lucide-react";
import { NotificationPopover } from "@/components/NotificationPopover";
import { HospitalSwitcher } from "./HospitalSwitcher";
import { UserMenu } from "./UserMenu";
import type { CurrentUser } from "./useCurrentUser";

type Props = { title: string; user: CurrentUser; onOpenMenu: () => void; onLogout: () => void };

export function ShellHeader({ title, user, onOpenMenu, onLogout }: Props) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-white px-4 md:px-5">
      {/* the side nav is a drawer below 1024px */}
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open navigation"
        className="-ml-2 rounded p-2 text-gray-700 hover:bg-gray-100 lg:hidden"
      >
        <Menu className="size-5" />
      </button>
      <h1 className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900">{title}</h1>
      <HospitalSwitcher />
      <NotificationPopover />
      {/* below 1024px the side-nav user card is hidden in the drawer, so keep the profile reachable here */}
      <div className="lg:hidden">
        <UserMenu user={user} variant="avatar" />
      </div>
      <button
        type="button"
        onClick={onLogout}
        aria-label="Log out"
        title="Log out"
        className="rounded p-2 text-gray-700 hover:bg-gray-100"
      >
        <LogOut className="size-4" />
      </button>
    </header>
  );
}
