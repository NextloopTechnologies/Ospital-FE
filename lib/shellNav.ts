export type ShellNavItem = {
  label?: string;
  path?: string;
  icon?: any;
  activeIcon?: any;
  /** Sub-pages shown under the entry (e.g. OPD > Appointments). The entry's path is their common prefix. */
  children?: ShellNavItem[];
};
export type RoleMenu = { role: string; menu: ShellNavItem[] };

type NavEntry = ShellNavItem & { roles: string[] };

/** Turns one list of entries (each with the roles that see it) into a menu per role, keeping list order. */
export const buildRoleMenus = (entries: NavEntry[], roles: string[]): RoleMenu[] =>
  roles.map((role) => ({
    role,
    menu: entries.filter((e) => e.roles.includes(role)).map(({ roles: _roles, ...item }) => item),
  }));

export const getMenuForRole = (navItems: RoleMenu[], role?: string | null): ShellNavItem[] =>
  navItems.find((entry) => entry.role === role)?.menu ?? [];

/** "/claims" stays active on "/claims/123"; "/" only matches itself. */
export const isNavActive = (itemPath: string | undefined, pathname: string) => {
  if (!itemPath) return false;
  if (itemPath === "/") return pathname === "/";
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
};

// Routes that are not in the menu but still need a header title.
const EXTRA_TITLES: Record<string, string> = {
  "/newClaim": "New Claim",
  "/design-system": "Design system",
  "/opd/check-in": "OPD / Check-in and bill",
  "/opd/emergency-records": "OPD / Emergency records",
};

/** Sub-pages are titled "Parent / Child", e.g. "OPD / Appointments". */
const withChildren = (menu: ShellNavItem[]): ShellNavItem[] =>
  menu.flatMap((item) => [
    item,
    ...(item.children ?? []).map((child) => ({ ...child, label: `${item.label} / ${child.label}` })),
  ]);

export const getPageTitle = (menu: ShellNavItem[], pathname: string) => {
  const extra = Object.keys(EXTRA_TITLES).find((p) => isNavActive(p, pathname));
  if (extra) return EXTRA_TITLES[extra];
  const match = withChildren(menu)
    .filter((item) => isNavActive(item.path, pathname))
    .sort((a, b) => (b.path?.length ?? 0) - (a.path?.length ?? 0))[0];
  return match?.label ?? "";
};
