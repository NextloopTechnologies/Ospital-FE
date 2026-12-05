"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { navItems } from "@/constants/menu";
import { getManagerChatsUnReadCount } from "@/services/comments";
import { logout } from "@/services/auth";
import { UserRole } from "@/types/comments";
import { getMenuForRole, getPageTitle } from "@/lib/shellNav";
import { HospitalProvider } from "./HospitalProvider";
import { ShellHeader } from "./ShellHeader";
import { ShellSidebar } from "./ShellSidebar";
import { ProfileEditModal } from "@/components/ProfileEditModal";
import { useCurrentUser } from "./useCurrentUser";

// The single Claim Desk shell: side nav + header (hospital switcher, notifications, logout) + content.
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);
  const [unreadChats, setUnreadChats] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const user = useCurrentUser();

  useEffect(() => {
    const userRole = Cookies.get("user_role") ?? null;
    setRole(userRole);
    if (userRole && userRole !== UserRole.HOSPITAL) {
      getManagerChatsUnReadCount()
        .then((res) => res.status === 200 && setUnreadChats(res.data.count))
        .catch((err) => console.error("Failed to fetch unread chats:", err));
    }
  }, []);

  useEffect(() => setMobileOpen(false), [pathname]);

  const menu = getMenuForRole(navItems, role);
  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <HospitalProvider>
      <div className="flex min-h-screen w-full bg-[#eff3f4]">
        <ShellSidebar
          menu={menu}
          pathname={pathname}
          unreadChats={role === UserRole.HOSPITAL_MANAGER ? unreadChats : 0}
          user={user}
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <ShellHeader
            title={getPageTitle(menu, pathname)}
            user={user}
            onOpenMenu={() => setMobileOpen(true)}
            onLogout={handleLogout}
          />
          <main className="min-w-0 flex-1">{children}</main>
        </div>
        <ProfileEditModal
          openEditProfile={user.editOpen}
          setOpenEditProfile={user.setEditOpen}
          profileData={user.profileData}
        />
      </div>
    </HospitalProvider>
  );
}
