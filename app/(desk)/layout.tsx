import { AppShell } from "@/components/shell/AppShell";

// Every Claim Desk screen lives in this route group, so the shell is mounted once and reused.
export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
