"use client";

import { Building2 } from "lucide-react";
import { FilterSelect } from "@/components/FilterSelect";
import { useHospital } from "./HospitalProvider";

export function HospitalSwitcher() {
  const { hospitals, hospitalId, setHospitalId, canSwitch, ready } = useHospital();

  if (!ready) return null;

  if (!canSwitch) {
    const name = localStorage.getItem("hospitalName");
    if (!name || name === "undefined" || name === "null") return null;
    return (
      <div className="hidden sm:flex items-center gap-2 text-sm text-gray-700" data-testid="hospital-label">
        <Building2 className="size-4 text-[var(--brand-primary)]" aria-hidden />
        <span className="max-w-[10rem] truncate">{name}</span>
      </div>
    );
  }

  return (
    <FilterSelect
      value={hospitalId}
      onChange={setHospitalId}
      options={hospitals.map((h) => ({ value: h.id, label: h.name }))}
      allLabel="All hospitals"
      ariaLabel="Switch hospital"
      testId="hospital-switcher"
      className="h-9 w-[10rem] md:w-[13rem] bg-white"
      icon={<Building2 className="size-4 text-[var(--brand-primary)]" aria-hidden />}
    />
  );
}
