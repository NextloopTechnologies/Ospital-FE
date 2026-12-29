"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLoad } from "@/components/opd/appointments/useAppointments";
import { Button } from "@/components/ui/button";
import { formatMobile } from "@/lib/appointments";
import { minutesLeft } from "@/lib/registration";
import { GENDER_LABEL, SCAN_QUEUE_REFRESH_MS } from "@/mocks/registration";
import { registrationService } from "@/services/registration";
import type { ScanProfile } from "@/types/registration";
import SectionCard from "./SectionCard";

function PanelList<T>({ items, name, failed, onRetry, empty, className, children }: {
  items: T[] | undefined;
  name: string;
  failed: boolean;
  onRetry: () => void;
  empty: string;
  className: string;
  children: (item: T) => React.ReactNode;
}) {
  if (failed) {
    return (
      <div role="alert" className="space-y-2 rounded-lg bg-critical-bg p-3 text-sm text-critical-text">
        <p>The {name} could not be loaded.</p>
        <Button size="sm" variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  if (!items) return <div role="status" aria-label={`Loading the ${name}`} className="h-16 animate-pulse rounded-lg bg-muted" />;
  if (items.length === 0) return <p className="rounded-lg border bg-background p-3 text-sm text-muted-foreground">{empty}</p>;
  return <ul className={className}>{items.map(children)}</ul>;
}

/** The time now, updated only when a profile's minutes left change. */
function useMinuteClock(profiles: ScanProfile[] | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => setNow(Date.now()), [profiles]);
  useEffect(() => {
    const open = (profiles ?? []).map((p) => Date.parse(p.expiresAt) - now).filter((left) => left > 0);
    if (open.length === 0) return;
    const nextChange = now + Math.min(...open.map((left) => left % 60_000 || 60_000));
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, nextChange - Date.now()) + 50);
    return () => clearTimeout(timer);
  }, [profiles, now]);
  return now;
}

export function ScanQueueCard({ version, onFirstLoad, onConfirm, onReject }: {
  version: number;
  onFirstLoad: (first: ScanProfile) => void;
  onConfirm: (profile: ScanProfile) => void;
  onReject: (profile: ScanProfile) => Promise<void>;
}) {
  const { data, status, reload } = useLoad(`queue|${version}`, (signal) => registrationService.getScanQueue({ signal }));
  const now = useMinuteClock(data);
  const loaded = useRef(false);
  const [rejecting, setRejecting] = useState<string | null>(null);

  useEffect(() => {
    if (!data || loaded.current) return;
    loaded.current = true;
    if (data[0]) onFirstLoad(data[0]);
  }, [data, onFirstLoad]);

  useEffect(() => {
    const timer = setInterval(() => !document.hidden && reload(), SCAN_QUEUE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const profiles = data?.filter((p) => minutesLeft(p.expiresAt, now) > 0);

  const reject = async (profile: ScanProfile) => {
    setRejecting(profile.id);
    await onReject(profile);
    setRejecting(null);
  };

  return (
    <SectionCard id="scan-title" title="Scan and Share queue" busy={!data && status === "loading"}>
      <p className="mb-3 text-xs text-muted-foreground">
        Profiles sent by patients who scanned the counter QR. A token lasts 30 minutes and no patient is saved until a clerk confirms.
      </p>
      <PanelList
        items={profiles}
        name="queue"
        failed={!data && status === "error"}
        onRetry={reload}
        empty="No profiles are waiting."
        className="divide-y rounded-lg border bg-background"
      >
        {(profile) => (
          <li key={profile.id} className="flex items-center justify-between gap-2 p-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{profile.name}</p>
              <p className="text-xs text-muted-foreground">
                {profile.age} years · {GENDER_LABEL[profile.sex]} · {formatMobile(profile.mobile)} · {minutesLeft(profile.expiresAt, now)} min left
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" onClick={() => onConfirm(profile)} disabled={rejecting === profile.id} aria-label={`Confirm ${profile.name}`}>
                Confirm
              </Button>
              <Button size="sm" variant="outline" onClick={() => reject(profile)} loading={rejecting === profile.id} aria-label={`Reject ${profile.name}`}>
                Reject
              </Button>
            </div>
          </li>
        )}
      </PanelList>
    </SectionCard>
  );
}

export function DeskTasksCard() {
  const router = useRouter();
  const { data, status, reload } = useLoad("tasks", (signal) => registrationService.getDeskTasks({ signal }));
  return (
    <SectionCard id="tasks-title" title="Tasks for the desk" busy={status === "loading"}>
      <PanelList
        items={data?.filter((task) => task.count > 0)}
        name="tasks"
        failed={status === "error"}
        onRetry={reload}
        empty="Nothing is waiting for the desk."
        className="space-y-2"
      >
        {({ id, label, count, path }) => (
          <li key={id} className="flex items-center justify-between gap-2">
            <span className="text-sm text-foreground">
              {label} · {count}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => path && router.push(path)}
              disabled={!path}
              title={path ? undefined : "This screen is not available yet"}
              aria-label={`Open ${label}`}
            >
              Open
            </Button>
          </li>
        )}
      </PanelList>
    </SectionCard>
  );
}
