"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ChevronDown,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Stethoscope,
  UserCog,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import clsx from "clsx";
// same transparent OSpital logo the login screen uses
import ospitalLogo from "@/assets/logo/ospital-logo-transparent.png";
import { isNavActive, type ShellNavItem } from "@/lib/shellNav";
import { UserMenu } from "./UserMenu";
import type { CurrentUser } from "./useCurrentUser";

const NAV_ICONS: Record<string, LucideIcon> = {
  "/": LayoutDashboard,
  "/claims": FileText,
  "/opd": Stethoscope,
  "/patients": Users,
  "/settlements": Wallet,
  "/manager-chat": MessageSquare,
  "/user": UserCog,
};

type Props = {
  menu: ShellNavItem[];
  pathname: string;
  unreadChats: number;
  user: CurrentUser;
  mobileOpen: boolean;
  onClose: () => void;
};

export function ShellSidebar({ menu, pathname, unreadChats, user, mobileOpen, onClose }: Props) {
  return (
    <>
      {/* backdrop for the drawer (<1024px) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={onClose} aria-hidden />
      )}
      <aside
        aria-label="Primary"
        className={clsx(
          "fixed inset-y-0 left-0 z-40 flex h-screen w-[200px] flex-col border-r bg-white transition-transform",
          "lg:sticky lg:top-0 lg:z-auto lg:shrink-0 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-start justify-between px-4 pt-5 pb-6">
          <Image src={ospitalLogo} alt="OSpital – The AI operating system for your hospital" className="h-auto w-[150px]" priority />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded p-1.5 hover:bg-gray-100 lg:hidden"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {menu.map((item) =>
            item.children?.length ? (
              <NavGroup key={item.label} item={item} pathname={pathname} onNavigate={onClose} />
            ) : (
              <NavLink
                key={item.label}
                item={item}
                active={isNavActive(item.path, pathname)}
                badge={item.path === "/manager-chat" && !isNavActive(item.path, pathname) ? unreadChats : 0}
                onNavigate={onClose}
              />
            )
          )}
        </nav>

        <div className="border-t p-2">
          <UserMenu user={user} variant="card" />
        </div>
      </aside>
    </>
  );
}

const itemClasses = (active: boolean) =>
  clsx(
    "flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold",
    active ? "bg-primary text-white" : "text-gray-700 hover:bg-gray-100"
  );

function NavLink({ item, active, badge, onNavigate }: { item: ShellNavItem; active: boolean; badge: number; onNavigate: () => void }) {
  const Icon = NAV_ICONS[item.path ?? ""] ?? FileText;
  return (
    <Link href={item.path ?? "#"} aria-current={active ? "page" : undefined} onClick={onNavigate} className={itemClasses(active)}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span>{item.label}</span>
      {badge > 0 && <span className="ml-auto rounded-full bg-primary px-1.5 text-[11px] text-white">{badge}</span>}
    </Link>
  );
}

// An entry with sub-pages (OPD): opens and closes, and starts open while one of its pages is showing.
function NavGroup({ item, pathname, onNavigate }: { item: ShellNavItem; pathname: string; onNavigate: () => void }) {
  const active = isNavActive(item.path, pathname);
  const [open, setOpen] = useState(active);
  const Icon = NAV_ICONS[item.path ?? ""] ?? FileText;
  const listId = `nav-${item.label?.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)} className={itemClasses(active)}>
        <Icon className="size-4 shrink-0" aria-hidden />
        <span>{item.label}</span>
        <ChevronDown className={clsx("ml-auto size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <ul id={listId} className="mt-1 space-y-0.5 ml-6">
          {item.children!.map((child) => {
            const childActive = isNavActive(child.path, pathname);
            return (
              <li key={child.label}>
                <Link
                  href={child.path ?? "#"}
                  aria-current={childActive ? "page" : undefined}
                  onClick={onNavigate}
                  className={clsx(
                    "block rounded-md py-1.5 pr-3 pl-4 text-xs",
                    childActive ? "border-l-2 border-primary bg-accent font-semibold text-primary" : "text-gray-700 hover:bg-gray-100"
                  )}
                >
                  {child.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
