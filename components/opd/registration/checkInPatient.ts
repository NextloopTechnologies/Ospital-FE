import { toast } from "sonner";
import { errorMessage } from "@/components/opd/appointments/useAppointments";
import { registrationService } from "@/services/registration";
import type { Patient } from "@/types/appointments";

export async function checkInPatient({ id, name }: Pick<Patient, "id" | "name">) {
  try {
    const record = await registrationService.checkIn(id);
    toast.success(`${name} checked in.`);
    return record;
  } catch (e) {
    toast.error(errorMessage(e, "The patient could not be checked in."));
    return null;
  }
}
