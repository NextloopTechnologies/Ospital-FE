"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/ui/dialog";
import {
  defaultDoctorId,
  doctorsIn,
  formatDayTitle,
  nextForOffer,
  offerProblem,
  patientSubline,
  roomsOf,
  slotRange,
  summarizeSession,
  toDateKey,
} from "@/lib/appointments";
import { minutesBetween } from "@/lib/schedule";
import { BOOKED_VIA_LABEL, VIEW_OPTIONS } from "@/mocks/opdConfig";
import { appointmentsService } from "@/services/appointments";
import type { Appointment, AppointmentFilters, Doctor, Slot, WaitListEntry } from "@/types/appointments";
import AddToWaitListDialog from "./AddToWaitListDialog";
import AppointmentListView, { ListFilters } from "./AppointmentListView";
import { FORM_DIALOG, InfoNote, LoadError, Segmented } from "./AppointmentParts";
import BookSlotDialog from "./BookSlotDialog";
import DaySlotTable, { type SlotActions } from "./DaySlotTable";
import DoctorSelector from "./DoctorSelector";
import ReasonDialog from "./ReasonDialog";
import RegisterPatientDialog from "./RegisterPatientDialog";
import { RulesCard, SessionSummaryCard, WaitListCard } from "./SessionPanels";
import { errorMessage, useAppointmentList, useDaySchedule, useDebounced, useDoctors, useOfferExpiry, useWaitList } from "./useAppointments";

type View = "day" | "list";

const NO_LIST_FILTERS: Omit<AppointmentFilters, "date"> = { doctorId: "", status: "all", patient: "" };

// one empty list each, so the memoized tables do not redraw for a new but equal []
const NO_DOCTORS: Doctor[] = [];
const NO_SLOTS: Slot[] = [];
const NO_APPOINTMENTS: Appointment[] = [];

type DialogState =
  | { kind: "book" | "walk-in"; time?: string }
  | { kind: "check-in" | "move" | "cancel" | "update"; appointment: Appointment }
  | { kind: "wait-list" }
  | { kind: "offer"; time: string }
  | { kind: "remove-wait"; entry: WaitListEntry }
  | null;

const PAGE_DESCRIPTION =
  "One day per doctor. Each slot is open, booked, arrived or blocked. Reschedule and cancel always ask for a reason.";

const pageTitle = (date: string) => `Appointments · ${formatDayTitle(date)}`;

export default function AppointmentsPage() {
  const router = useRouter();
  const [view, setView] = useState<View>("day");
  // the Day view is always today; the List view has its own date filter
  const [date] = useState(() => toDateKey(new Date()));
  const [listDate, setListDate] = useState(date);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [specialisation, setSpecialisation] = useState("");
  const [filters, setFilters] = useState<Omit<AppointmentFilters, "date">>(NO_LIST_FILTERS);
  const [version, setVersion] = useState(0);
  const [dialog, setDialog] = useState<DialogState>(null);

  const doctors = useDoctors(date);
  const doctorList = doctors.data ?? NO_DOCTORS;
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
  const hasSession = !!doctor?.sessions.length;
  const schedule = useDaySchedule(showDay && hasSession ? doctor.id : null, date, version);
  const waitList = useWaitList(showDay && hasSession ? doctor.id : null, date, version);
  // the patient search waits for a pause in typing; an emptied one applies at once
  const settledPatient = useDebounced(filters.patient);
  const patient = filters.patient.trim() ? settledPatient : "";
  const list = useAppointmentList(showDay ? null : { ...filters, patient, date: listDate }, version);

  const listDay = useDoctors(showDay ? null : listDate);
  const listDoctors = listDay.status === "ready" ? listDay.data!.filter((d) => !filters.doctorId || d.id === filters.doctorId) : NO_DOCTORS;
  const onLeave = listDoctors.filter((d) => d.onLeave);

  // data for another doctor or day stays on screen only while the new one loads
  const scheduleFits = schedule.data?.doctor.id === doctorId && schedule.data?.date === date;
  const slots = scheduleFits ? schedule.data!.slots : NO_SLOTS;
  const waitEntries = (waitList.data ?? []).filter((w) => w.doctorId === doctorId && w.date === date);
  const doctorName = (id: string) => doctorList.find((d) => d.id === id)?.name ?? "the doctor";

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useOfferExpiry(waitList.data, refresh);

  const closeDialog = () => setDialog(null);
  const back = { label: "Back", onClick: closeDialog };

  const changed = (message: string) => {
    toast.success(message);
    closeDialog();
    refresh();
  };

  /** Runs a confirmed action that needs no form; its dialog lets only one run at a time. */
  const runAction = async (work: () => Promise<string>, fallback: string) => {
    try {
      changed(await work());
    } catch (e) {
      toast.error(errorMessage(e, fallback));
    }
  };

  // stable, so opening a dialog does not redraw the tables behind it
  const actions = useMemo<SlotActions>(() => ({
    onBook: (time) => setDialog({ kind: "book", time }),
    onWalkIn: (time) => setDialog({ kind: "walk-in", time }),
    onCheckIn: (appointment) => setDialog({ kind: "check-in", appointment }),
    onUpdate: (appointment) => setDialog({ kind: "update", appointment }),
    onMove: (appointment) => setDialog({ kind: "move", appointment }),
    onCancel: (appointment) => setDialog({ kind: "cancel", appointment }),
    onOffer: (time) => setDialog({ kind: "offer", time }),
    onSchedule: () => router.push(`/opd/schedule?doctor=${doctorId}`),
  }), [router, doctorId]);

  const viewDoctorDay = useCallback((a: Appointment) => {
    setSpecialisation("");
    setDoctorId(a.doctorId);
    setView("day");
  }, []);

  // why the slot in the offer dialog cannot be offered to anyone
  let offerBlocked = dialog?.kind === "offer" ? offerProblem(waitEntries, dialog.time) : null;
  if (offerBlocked && waitList.status === "error") offerBlocked = "The wait list could not be loaded. Try again.";

  const checkIn = ({ id, patient }: Appointment) =>
    runAction(async () => {
      await appointmentsService.checkIn(id);
      return `${patient.name} checked in.`;
    }, "The patient could not be checked in.");

  const offerSlot = (time: string) =>
    runAction(async () => {
      const updated = await appointmentsService.offerSlot(doctorId!, date, time);
      const offered = updated.find((w) => w.status === "offered" && w.offeredTime === time);
      return `${time} offered to ${offered?.patient.name ?? "the wait list"} on WhatsApp for 15 minutes.`;
    }, "The slot could not be offered.");

  const removeFromWaitList = ({ id, patient }: WaitListEntry) =>
    runAction(async () => {
      await appointmentsService.removeFromWaitList(id);
      return `${patient.name} was removed from the wait list.`;
    }, "The patient could not be removed.");

  return (
    <div className="w-full space-y-4 p-3">
      <header className="space-y-1">
        <h2 className="text-xl font-bold text-foreground">{pageTitle(showDay ? date : listDate)}</h2>
        <p className="text-sm text-muted-foreground">{PAGE_DESCRIPTION}</p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Segmented<View> label="View" value={view} onChange={setView} options={VIEW_OPTIONS} />
        <div className="ml-auto flex gap-2">
          <Button onClick={() => setDialog({ kind: "walk-in" })} disabled={doctorList.length === 0}>
            <Plus aria-hidden="true" /> Walk-in
          </Button>
        </div>
      </div>

      {doctors.status === "error" && <LoadError message="The doctors for this day could not be loaded." onRetry={doctors.reload} />}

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
                {hasSession && schedule.status === "error" ? (
                  <LoadError message="This doctor's day could not be loaded." onRetry={schedule.reload} />
                ) : (
                  <DaySlotTable
                    doctor={doctor}
                    slots={slots}
                    loading={schedule.status === "loading" || !doctor}
                    actions={actions}
                  />
                )}
              </div>

              <aside aria-label="Session" className="grid content-start items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1">
                <SessionSummaryCard
                  summary={scheduleFits ? summarizeSession(slots) : null}
                  room={doctor ? roomsOf(doctor.sessions) : null}
                  loading={schedule.status === "loading"}
                />
                <WaitListCard
                  entries={waitEntries}
                  status={!doctor ? "loading" : hasSession ? waitList.status : "ready"}
                  onRemove={(entry) => setDialog({ kind: "remove-wait", entry })}
                  onAdd={() => setDialog({ kind: "wait-list" })}
                  onRetry={waitList.reload}
                  disabled={!hasSession}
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
          {listDoctors.flatMap((d) =>
            d.sessions.map(
              ({ id, label, start, end, moved }) =>
                moved && (
                  <InfoNote key={id} tone="warning">
                    {d.name}: the {label} session is delayed by {minutesBetween(moved.fromStart, start)} minutes. It runs {start}–{end} instead of {moved.fromStart}–{moved.fromEnd}.
                  </InfoNote>
                ),
            ),
          )}
          {onLeave.length > 0 && (
            <InfoNote tone="warning">
              On leave on {formatDayTitle(listDate)}: {onLeave.map((d) => d.name).join(", ")}. Nothing can be booked with them that day.
            </InfoNote>
          )}
          <AppointmentListView
            date={listDate}
            rows={list.data ?? NO_APPOINTMENTS}
            status={list.status}
            doctors={doctorList}
            onRetry={list.reload}
            onView={listDate === date ? viewDoctorDay : undefined}
            onMove={actions.onMove}
            onCancel={actions.onCancel}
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
          onClose={closeDialog}
          onBooked={changed}
        />
      )}
      {dialog?.kind === "check-in" && (
        <ActionDialog
          open
          onClose={closeDialog}
          {...FORM_DIALOG}
          title={`Check in ${dialog.appointment.patient.name}`}
          description={`${patientSubline(dialog.appointment)} · ${doctorName(dialog.appointment.doctorId)}`}
          secondaryAction={back}
          primaryAction={{ label: "Check in", onClick: () => checkIn(dialog.appointment) }}
        >
          <dl className="grid grid-cols-2 gap-3">
            {[
              ["Slot", slotRange(dialog.appointment.time, slots.find((s) => s.time === dialog.appointment.time)?.minutes ?? 0)],
              ["Room", (doctor && roomsOf(doctor.sessions)) ?? "—"],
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
          onClose={closeDialog}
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
          onClose={closeDialog}
          onSave={async (registration) => {
            const updated = await appointmentsService.completeRegistration(dialog.appointment.id, registration);
            return `${updated.patient.name} is registered as ${updated.patient.patientNumber}. They can be checked in now.`;
          }}
          onUseExisting={async (existing) => {
            const { patient: linked } = await appointmentsService.linkPatient(dialog.appointment.id, existing.id);
            return `The ${dialog.appointment.time} booking is now for ${linked.name}, ${linked.patientNumber}.`;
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
          onClose={closeDialog}
          onAdded={changed}
        />
      )}
      {dialog?.kind === "offer" && (
        <ActionDialog
          open
          onClose={closeDialog}
          size="sm"
          title={`Offer the ${dialog.time} slot to the wait list?`}
          description={
            offerBlocked ??
            `${nextForOffer(waitEntries, dialog.time)?.patient.name} gets a WhatsApp message offering ${dialog.time} with ${doctor?.name ?? "the doctor"}. They have 15 minutes to accept, then it goes to the next person.`
          }
          secondaryAction={back}
          primaryAction={offerBlocked ? undefined : { label: "Send offer", onClick: () => offerSlot(dialog.time) }}
        />
      )}
      {dialog?.kind === "remove-wait" && (
        <ActionDialog
          open
          onClose={closeDialog}
          size="sm"
          title="Remove from the wait list?"
          description={`${dialog.entry.patient.name} will no longer be offered a cancelled slot with ${doctor?.name ?? "this doctor"} today.${dialog.entry.offeredTime ? ` Their offer for ${dialog.entry.offeredTime} is withdrawn.` : ""}`}
          secondaryAction={back}
          primaryAction={{ label: "Remove", variant: "destructive", onClick: () => removeFromWaitList(dialog.entry) }}
        />
      )}
    </div>
  );
}
