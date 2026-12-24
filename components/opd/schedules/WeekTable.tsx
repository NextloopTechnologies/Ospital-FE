"use client";

import DataTableHeader from "@/components/opd/common/DataTable/DataTableHeader";
import { WEEK_COLUMNS } from "@/components/opd/config/tableColumns";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { overlaps } from "@/lib/appointments";
import { addDays, blocksOn, formatDay, formatLeave, leaveOnWeekday, periodOf, sessionsOn, weekdayName, weekdayOf } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { PERIODS, WEEKDAYS } from "@/mocks/opdConfig";
import { Info } from "lucide-react";
import type { DoctorSchedule, SessionPeriod, Weekday, WeeklySession } from "@/types/schedule";

export type WeekCell = { weekday: Weekday; period: SessionPeriod };

export const sessionIn = (schedule: DoctorSchedule, { weekday, period }: WeekCell) =>
  schedule.sessions.find((s) => s.weekday === weekday && periodOf(s.start) === period) ?? null;

/** What changes a session the next time its weekday comes round: blocked time or a late doctor. */
function comingChanges(schedule: DoctorSchedule, session: WeeklySession, today: string): string[] {
  const date = addDays(today, (session.weekday - weekdayOf(today) + 7) % 7);
  const onDay = sessionsOn(schedule, date).find((s) => s.id === session.id);
  if (!onDay) return [];
  return [
    ...(onDay.moved ? [`Moved to ${onDay.start}–${onDay.end} ${formatDay(date)}`] : []),
    ...blocksOn(schedule, date).filter((b) => overlaps(b, onDay)).map((b) => `Blocked ${b.start}–${b.end} ${formatDay(date)}`),
  ];
}

const ChangeInfo = ({ details }: { details: string[] }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <span
        role="img"
        aria-label={details.join(". ")}
        tabIndex={0}
        className="ml-1 inline-flex size-4 shrink-0 items-center justify-center rounded-full text-warning-text outline-none focus-ring"
      >
        <Info className="size-3.5" aria-hidden="true" />
      </span>
    </TooltipTrigger>
    <TooltipContent side="top" className="max-w-48">
      {details.map((detail) => (
        <span key={detail} className="block">
          {detail}
        </span>
      ))}
    </TooltipContent>
  </Tooltip>
);

/** The weekly pattern. Choosing a session opens it in the form below; choosing an empty cell adds one there. */
export default function WeekTable({ schedule, selected, today, onSelect }: {
  schedule: DoctorSchedule;
  selected: WeekCell;
  today: string;
  onSelect: (cell: WeekCell) => void;
}) {
  const inUse = (period: SessionPeriod) => selected.period === period || schedule.sessions.some((s) => periodOf(s.start) === period);
  // most doctors sit in the morning and evening, so Afternoon shows only when it is used
  const periods = PERIODS.filter((period) => period !== "afternoon" || inUse(period));

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card">
      <Table>
        <DataTableHeader columns={WEEK_COLUMNS} />
        <TableBody>
          {periods.map((period, row) => (
            <TableRow key={period} className="hover:bg-transparent">
              <TableCell className="pr-1 pl-3 font-semibold capitalize lg:pl-4">{period}</TableCell>
              {WEEKDAYS.map(({ value: weekday }) => {
                const session = sessionIn(schedule, { weekday, period });
                const leave = session ? leaveOnWeekday(schedule, weekday, today) : null;
                const note = row === 0 ? schedule.dayNotes[weekday] : undefined;
                const changes = session ? comingChanges(schedule, session, today) : [];
                const details = [...changes, ...(leave ? [`On leave ${formatLeave(leave)}`] : [])];
                const isSelected = selected.weekday === weekday && selected.period === period;
                const name = `${weekdayName(weekday)} ${period}`;
                return (
                  <TableCell key={weekday} className="p-0.5 align-top lg:p-1">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={session ? `${name}, ${session.start} to ${session.end}, room ${session.room}${leave ? `, on leave ${formatLeave(leave)}` : ""}` : `${name}, ${note ?? "no session"}. Add a session`}
                      onClick={() => onSelect({ weekday, period })}
                      className={cn(
                        "focus-ring flex min-h-12 w-full flex-col items-start justify-start rounded-lg border border-transparent px-1 py-1.5 text-left lg:px-2 outline-none hover:bg-accent",
                        isSelected && "border-primary bg-accent",
                      )}
                    >
                      {session && leave?.isNext ? (
                        <>
                          <StatusChip tone="warning" showIcon={false} label="On leave" />
                          <ChangeInfo details={[`On leave ${formatLeave(leave)}`, ...changes]} />
                        </>
                      ) : session ? (
                        <>
                          <span className="text-sm whitespace-nowrap text-foreground">
                            {session.start}–{session.end}
                          </span>
                          <span className="flex w-full items-center justify-between gap-1">
                            <span className="text-xs whitespace-nowrap text-muted-foreground">
                              Room {session.room} · max {session.maxBookings}
                            </span>
                            {details.length > 0 && <ChangeInfo details={details} />}
                          </span>
                        </>
                      ) : note ? (
                        <StatusChip tone="warning" showIcon={false} label={note} />
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </button>
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
