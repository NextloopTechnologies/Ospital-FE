import { useRef, useState } from "react";
import { errorMessage } from "@/components/opd/appointments/useAppointments";
import { registrationService } from "@/services/registration";
import type { PatientRecord } from "@/types/registration";

export function usePatientSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PatientRecord[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef(0);

  const change = (next: string) => {
    latest.current++;
    setQuery(next);
    setResults(null);
    setLoading(false);
    setError("");
  };

  const search = async () => {
    if (!query.trim()) {
      setError("Enter a mobile number, name or patient number.");
      return;
    }
    const ticket = ++latest.current;
    setLoading(true);
    setResults(null);
    setError("");
    try {
      const found = await registrationService.searchPatients(query.trim());
      if (ticket === latest.current) setResults(found);
    } catch (e) {
      if (ticket === latest.current) setError(errorMessage(e, "The search did not work. Try again."));
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  };

  return { query, results, loading, error, change, search };
}
