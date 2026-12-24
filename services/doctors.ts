// Doctor names for the pre-auth form. There is no doctor list API yet, so the names are the ones already on recent
// claims (the existing claims list). When a doctor list exists, only this function changes.
import { getClaimsByParams } from "@/services/claims";
import { uniqueDoctorNames } from "@/lib/doctorSuggestions";

const RECENT_CLAIMS = 200;

export async function getDoctorNames(hospitalId?: string): Promise<string[]> {
  const query = { skip: 0, take: RECENT_CLAIMS, sortBy: "createdAt", sortOrder: "desc" as const, ...(hospitalId ? { hospitalId } : {}) };
  const res = await getClaimsByParams(query);
  if (res?.status !== 200) throw new Error("Doctor names could not be loaded.");
  return uniqueDoctorNames((res.data?.data ?? []).map((claim: { doctorName?: string }) => claim.doctorName));
}
