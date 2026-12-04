import type { Hospital } from "@/types/hospital";

/** Selected-hospital value meaning "every hospital" (admin roles only). */
export const ALL_HOSPITALS = "";
export const HOSPITAL_STORAGE_KEY = "selectedHospitalId";

// Only these roles can look at more than their own hospital; the API scopes the rest by token.
const HOSPITAL_SWITCH_ROLES = ["ADMIN", "SUPER_ADMIN"];

export const canSwitchHospital = (role?: string | null) =>
  !!role && HOSPITAL_SWITCH_ROLES.includes(role);

/** Keeps a stored selection only if that hospital still exists; otherwise falls back to "all". */
export const resolveSelectedHospital = (hospitals: Hospital[], storedId?: string | null) =>
  storedId && hospitals.some((h) => h.id === storedId) ? storedId : ALL_HOSPITALS;

/** Query params that scope a list request to the selected hospital. */
export const hospitalScopeParams = (hospitalId?: string | null) =>
  hospitalId ? { hospitalUserId: hospitalId } : {};

/** "198000" -> "Rs 1,98,000" */
export const formatRupees = (amount: number) =>
  `Rs ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount)}`;
