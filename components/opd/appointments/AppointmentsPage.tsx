"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/ui/dialog";
import { BOOKED_VIA_LABEL, defaultDoctorId, doctorsIn, formatDayTitle, patientSubline, slotRange, summarizeSession, toDateKey } from "@/lib/appointments";
import { appointmentsService } from "@/services/appointments";
import type { Appointment, AppointmentFilters, WaitListEntry } from "@/types/appointments";
import AddToWaitListDialog from "./AddToWaitListDialog";
import AppointmentListView, { ListFilters } from "./AppointmentListView";
import { FORM_DIALOG, InfoNote, Segmented } from "./AppointmentParts";
import BookSlotDialog from "./BookSlotDialog";
import DaySlotTable, { type SlotActions } from "./DaySlotTable";
import DoctorSelector from "./DoctorSelector";
import ReasonDialog from "./ReasonDialog";
import RegisterPatientDialog from "./RegisterPatientDialog";
import { RulesCard, SessionSummaryCard, WaitListCard } from "./SessionPanels";
import { errorMessage, useAppointmentList, useDaySchedule, useDoctors, useWaitList } from "./useAppointments";

type View = "day" | "list";

const NO_LIST_FILTERS: Omit<AppointmentFilters, "date"> = { doctorId: "", status: "all", patient: "" };

type DialogState =
  | { kind: "book" | "walk-in"; time?: string }
  | { kind: "check-in" | "move" | "cancel" | "update"; appointment: Appointment }
  | { kind: "wait-list" }
  | { kind: "offer"; time: string }
  | { kind: "remove-wait"; entry: WaitListEntry }
  | null;

export const PAGE_DESCRIPTION =
  "One day per doctor. Each slot is open, booked, arrived or blocked. Reschedule and cancel always ask for a reason.";

export const pageTitle = (date: string) => `Appointments · ${formatDayTitle(date)}`;

export default function AppointmentsPage() {
  const [view, setView] = useState<View>("day");
  // the Day view is always today; the List view has its own date filter
  const [date] = useState(() => toDateKey(new Date()));
  const [listDate, setListDate] = useState(date);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [specialisation, setSpecialisation] = useState("");
  const [filters, setFilters] = useState<Omit<AppointmentFilters, "date">>(NO_LIST_FILTERS);
  const [version, setVersion] = useState(0);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const doctors = useDoctors(date);
  const doctorList = doctors.data ?? [];
  // the Day view shows only a doctor the Find a doctor filters let through
  const shownDoctors = doctorsIn(doctorList, specialisation);
  const doctor = shownDoctors.find((d) => d.id === doctorId) ?? null;

  // keep the selected doctor while they are shown, else pick the first shown with a session that day
  useEffect(() => {
    if (!doctors.data) return;
    const shown = doctorsIn(doctors.data, specialisation);
    if (!shown.some((d) => d.id === doctorId)) setDoctorId(defaultDoctorId(shown));
  }, [doctors.data, doctorId, specialisation]);

  const showDay = view === "day";
  const schedule = useDaySchedule(showDay && doctor?.session ? doctor.id : null, date, version);
  const waitList = useWaitList(showDay && doctor?.session ? doctor.id : null, date, version);
  const list = useAppointmentList(showDay ? null : { ...filters, date: listDate }, version);

  // data for another doctor or day stays on screen only while the new one loads
  const scheduleFits = schedule.data?.doctor.id === doctorId && schedule.data?.date === date;
  const slots = scheduleFits ? schedule.data!.slots : [];
  const waitEntries = (waitList.data ?? []).filter((w) => w.doctorId === doctorId && w.date === date);
  const doctorName = (id: string) => doctorList.find((d) => d.id === id)?.name ?? "the doctor";

  const changed = (message: string) => {
    toast.success(message);
    setDialog(null);
    setVersion((v) => v + 1);
  };

  /** Runs a row action that needs no form; only one runs at a time. */
  const runAction = async (id: string, work: () => Promise<string>, fallback: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      toast.success(await work());
      setDialog(null);
      setVersion((v) => v + 1);
    } catch (e) {
      toast.error(errorMessage(e, fallback));
    } finally {
      setBusyId(null);
    }
  };

  const actions: SlotActions = {
    onBook: (time) => setDialog({ kind: "book", time }),
    onWalkIn: (time) => setDialog({ kind: "walk-in", time }),
    onCheckIn: (appointment) => setDialog({ kind: "check-in", appointment }),
    onUpdate: (appointment) => setDialog({ kind: "update", appointment }),
    onMove: (appointment) => setDialog({ kind: "move", appointment }),
    onCancel: (appointment) => setDialog({ kind: "cancel", appointment }),
    onOffer: (time) => setDialog({ kind: "offer", time }),
  };

  const checkIn = (appointment: Appointment) =>
    runAction(
      appointment.id,
      async () => {
        await appointmentsService.checkIn(appointment.id);
        return `${appointment.patient.name} checked in.`;
      },
      "The patient could not be checked in.",
    );

  const offerSlot = (time: string) =>
    runAction(
      `offer-${time}`,
      async () => {
        const updated = await appointmentsService.offerSlot(doctorId!, date, time);
        const offered = updated.find((w) => w.status === "offered" && w.offeredTime === time);
        return `${time} offered to ${offered?.patient.name ?? "the wait list"} on WhatsApp for 15 minutes.`;
      },
      "The slot could not be offered.",
    );

  const nextOnWaitList = waitEntries.find((w) => w.status === "next");

  const removeFromWaitList = (entry: WaitListEntry) =>
    runAction(
      entry.id,
      async () => {
        await appointmentsService.removeFromWaitList(entry.id);
        return `${entry.patient.name} was removed from the wait list.`;
      },
      "The patient could not be removed.",
    );

  return (
    <div className="w-full space-y-4 p-3">
      <header className="space-y-1">
        <h2 className="text-xl font-bold text-foreground">{pageTitle(showDay ? date : listDate)}</h2>
        <p className="text-sm text-muted-foreground">{PAGE_DESCRIPTION}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented<View>
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: "day", label: "Day" },
            { value: "list", label: "List" },
          ]}
        />
        <div className="ml-auto flex gap-2">
          <Button onClick={() => setDialog({ kind: "walk-in" })} disabled={doctorList.length === 0}>
            <Plus aria-hidden="true" /> Walk-in
          </Button>
        </div>
      </div>

      {doctors.status === "error" && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
          <p className="text-sm font-semibold text-critical-text">The doctors for this day could not be loaded.</p>
          <Button variant="outline" onClick={doctors.reload}>
            Try again
          </Button>
        </div>
      )}

      {showDay && doctors.status !== "error" && (
        <>
          {doctors.status === "loading" && doctorList.length === 0 ? (
            <div role="status" aria-label="Loading doctors" className="h-44 animate-pulse rounded-xl bg-muted" />
          ) : (
            <DoctorSelector
              doctors={doctorList}
              specialisation={specialisation}
              selectedId={doctor?.id ?? null}
              onSelect={setDoctorId}
              onSpecialisationChange={setSpecialisation}
              onClear={() => {
                setSpecialisation("");
                setDoctorId(defaultDoctorId(doctorList));
              }}
            />
          )}

          {doctors.status === "ready" && shownDoctors.length === 0 ? (
            <p role="status" className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground shadow-card">
              No doctor matches these filters. Clear the filters to see every doctor.
            </p>
          ) : (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_17.5rem]">
              <div className="min-w-0">
                {doctor?.session && schedule.status === "error" ? (
                  <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-critical bg-critical-bg p-8 text-center">
                    <p className="text-sm font-semibold text-critical-text">This doctor&apos;s day could not be loaded.</p>
                    <Button variant="outline" onClick={schedule.reload}>
                      Try again
                    </Button>
                  </div>
                ) : (
                  <DaySlotTable
                    session={doctor ? doctor.session : undefined}
                    slots={slots}
                    loading={schedule.status === "loading" || !doctor}
                    actions={actions}
                    canOffer={waitEntries.some((w) => w.status === "next")}
                  />
                )}
              </div>

              <aside aria-label="Session" className="grid content-start items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1">
                <SessionSummaryCard
                  summary={scheduleFits ? summarizeSession(slots) : null}
                  room={doctor?.session?.room ?? null}
                  loading={schedule.status === "loading"}
                />
                <WaitListCard
                  entries={waitEntries}
                  status={!doctor ? "loading" : doctor.session ? waitList.status : "ready"}
                  onRemove={(entry) => setDialog({ kind: "remove-wait", entry })}
                  onAdd={() => setDialog({ kind: "wait-list" })}
                  onRetry={waitList.reload}
                  disabled={!doctor?.session}
                />
                <RulesCard />
              </aside>
            </div>
          )}
        </>
      )}

      {!showDay && (
        <>
          <ListFilters
            filters={{ ...filters, date: listDate }}
            doctors={doctorList}
            onChange={({ date: nextDate, ...rest }) => {
              if (nextDate) setListDate(nextDate);
              setFilters((current) => ({ ...current, ...rest }));
            }}
            canReset={listDate !== date || filters.doctorId !== "" || filters.status !== "all" || filters.patient !== ""}
            onReset={() => {
              setListDate(date);
              setFilters(NO_LIST_FILTERS);
            }}
          />
          <AppointmentListView
            date={listDate}
            rows={list.data ?? []}
            status={list.status}
            doctors={doctorList}
            onRetry={list.reload}
            onView={
              listDate === date
                ? (a) => {
                    setSpecialisation("");
                    setDoctorId(a.doctorId);
                    setView("day");
                  }
                : undefined
            }
            onMove={(appointment) => setDialog({ kind: "move", appointment })}
            onCancel={(appointment) => setDialog({ kind: "cancel", appointment })}
          />
        </>
      )}

      {(dialog?.kind === "book" || dialog?.kind === "walk-in") && (
        <BookSlotDialog
          walkIn={dialog.kind === "walk-in"}
          doctors={doctorList}
          date={date}
          initialDoctorId={doctorId}
          initialTime={dialog.time}
          version={version}
          onClose={() => setDialog(null)}
          onBooked={changed}
        />
      )}
      {dialog?.kind === "check-in" && (
        <ActionDialog
          open
          onClose={() => setDialog(null)}
          {...FORM_DIALOG}
          title={`Check in ${dialog.appointment.patient.name}`}
          description={`${patientSubline(dialog.appointment)} · ${doctorName(dialog.appointment.doctorId)}`}
          secondaryAction={{ label: "Back", onClick: () => setDialog(null) }}
          primaryAction={{ label: "Check in", onClick: () => checkIn(dialog.appointment) }}
        >
          <dl className="grid grid-cols-2 gap-3">
            {[
              ["Slot", doctor?.session ? slotRange(dialog.appointment.time, doctor.session.slotMinutes) : dialog.appointment.time],
              ["Room", doctor?.session?.room ?? "—"],
              ["Mobile", dialog.appointment.patient.mobile],
              ["Booked via", BOOKED_VIA_LABEL[dialog.appointment.bookedVia]],
            ].map(([term, detail]) => (
              <div key={term}>
                <dt className="text-xs text-muted-foreground">{term}</dt>
                <dd className="font-semibold text-foreground">{detail}</dd>
              </div>
            ))}
          </dl>
          <InfoNote>Billing opens here once the Check-in and Bill screen is ready. For now this marks the patient as arrived.</InfoNote>
        </ActionDialog>
      )}
      {(dialog?.kind === "move" || dialog?.kind === "cancel") && (
        <ReasonDialog
          mode={dialog.kind}
          appointment={dialog.appointment}
          doctorName={doctorName(dialog.appointment.doctorId)}
          version={version}
          onClose={() => setDialog(null)}
          onDone={changed}
        />
      )}
      {dialog?.kind === "update" && (
        <RegisterPatientDialog
          title="Complete the registration"
          note={`Slot ${dialog.appointment.time} with ${doctorName(dialog.appointment.doctorId)}. Full registration is needed before check-in.`}
          saveLabel="Save registration"
          initialName={dialog.appointment.patient.name}
          initialMobile={dialog.appointment.patient.mobile}
          onClose={() => setDialog(null)}
          onSave={async (registration) => {
            const updated = await appointmentsService.completeRegistration(dialog.appointment.id, registration);
            return `${updated.patient.name} is registered as ${updated.patient.patientNumber}. They can be checked in now.`;
          }}
          onDone={changed}
        />
      )}
      {dialog?.kind === "wait-list" && doctor && (
        <AddToWaitListDialog
          doctorId={doctor.id}
          doctorName={doctor.name}
          date={date}
          entries={waitEntries}
          onClose={() => setDialog(null)}
          onAdded={changed}
        />
      )}
      {dialog?.kind === "offer" && (
        <ActionDialog
          open
          onClose={() => setDialog(null)}
          size="sm"
          title={`Offer the ${dialog.time} slot to the wait list?`}
          description={`${nextOnWaitList?.patient.name ?? "The first patient on the wait list"} gets a WhatsApp message offering ${dialog.time} with ${doctor?.name ?? "the doctor"}. They have 15 minutes to accept, then it goes to the next person.`}
          secondaryAction={{ label: "Back", onClick: () => setDialog(null) }}
          primaryAction={{ label: "Send offer", onClick: () => offerSlot(dialog.time) }}
        />
      )}
      {dialog?.kind === "remove-wait" && (
        <ActionDialog
          open
          onClose={() => setDialog(null)}
          size="sm"
          title="Remove from the wait list?"
          description={`${dialog.entry.patient.name} will no longer be offered a cancelled slot with ${doctor?.name ?? "this doctor"} today.`}
          secondaryAction={{ label: "Back", onClick: () => setDialog(null) }}
          primaryAction={{ label: "Remove", variant: "destructive", onClick: () => removeFromWaitList(dialog.entry) }}
        />
      )}
    </div>
  );
}
