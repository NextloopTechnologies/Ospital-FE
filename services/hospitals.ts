import { getUsersDropdown } from "@/services/users";
import { MOCK_HOSPITALS, getMockClaimsSummary } from "@/mocks/hospitals";
import type { ClaimsSummary, Hospital } from "@/types/hospital";

// A hospital is { id, name }. Set NEXT_PUBLIC_USE_MOCK_API=true to use mock data while the
// backend is not ready; otherwise the existing hospital-user dropdown is used.
const useMocks = () => process.env.NEXT_PUBLIC_USE_MOCK_API === "true";

export const getHospitals = async (): Promise<Hospital[]> => {
  if (useMocks()) return MOCK_HOSPITALS;
  const res = await getUsersDropdown("HOSPITAL");
  const rows: any[] = Array.isArray(res?.data) ? res.data : [];
  return rows
    .filter((row) => row?.id)
    .map((row) => ({ id: String(row.id), name: row.name ?? row.hospitalName ?? "Hospital" }));
};

// There is no summary endpoint yet, so this is always mocked. Replace the body with the real
// call (scoped by hospital) once the backend task lands; callers only see ClaimsSummary.
export const getClaimsSummary = async (hospitalId?: string): Promise<ClaimsSummary> =>
  getMockClaimsSummary(hospitalId);
