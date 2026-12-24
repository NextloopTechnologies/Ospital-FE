// For the real API (GET/PUT /v1/doctors/{id}/schedule), implement ScheduleService and change the assignment below.
import { mockScheduleService } from "@/services/schedule.mock";
import type { AppointmentsOptions } from "@/services/appointments";
import type { ChangeImpact, DoctorSchedule, FeeTable, NotifyChannel, ScheduleChange } from "@/types/schedule";

export interface ScheduleService {
  getSchedule(doctorId: string, options?: AppointmentsOptions): Promise<DoctorSchedule>;
  /** The bookings from today on that a change touches. It cannot be saved while any would be lost. */
  getChangeImpact(doctorId: string, change: ScheduleChange, options?: AppointmentsOptions): Promise<ChangeImpact>;
  /** Moves the lost bookings to the doctor's next open slots, tells the patients and returns how many moved. */
  moveAffectedBookings(doctorId: string, change: ScheduleChange): Promise<number>;
  saveChange(doctorId: string, change: ScheduleChange): Promise<void>;
  saveFees(doctorId: string, fees: FeeTable): Promise<void>;
  /** Moves one day's session and its bookings to `minutes` after the planned time (0 puts it back) and returns how many patients were told. */
  moveSession(doctorId: string, date: string, sessionId: string, minutes: number, channel: NotifyChannel): Promise<number>;
}

export const scheduleService: ScheduleService = mockScheduleService;
