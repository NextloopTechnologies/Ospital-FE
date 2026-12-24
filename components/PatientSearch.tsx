"use client";

import { useRef, useState } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type PatientResult = { id: string; name: string; hospital?: { name?: string } };

type Props = {
  id: string;
  term: string;
  onTermChange: (term: string) => void;
  /** called only when the person asks for a search */
  search: (term: string) => Promise<PatientResult[]>;
  /** name of the chosen patient; "" when none is chosen */
  selectedName: string;
  onSelect: (patient: PatientResult) => void;
  onClear: () => void;
  onAddNew: () => void;
  /** admins see which hospital each patient belongs to */
  showHospital?: boolean;
};

/** Patient lookup: type, press Search (or Enter), pick from the results. Typing alone does nothing. */
export default function PatientSearch({ id, term, onTermChange, search, selectedName, onSelect, onClear, onAddNew, showHospital = false }: Props) {
  const [results, setResults] = useState<PatientResult[] | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const request = useRef(0);

  const reset = () => {
    request.current++; // an answer still on its way is ignored
    setResults(null);
    setStatus("idle");
  };

  const runSearch = async () => {
    const wanted = term.trim();
    if (!wanted || status === "loading") return;
    const current = ++request.current;
    setStatus("loading");
    setResults(null);
    try {
      const found = await search(wanted);
      if (current !== request.current) return;
      setResults(found);
      setStatus("idle");
    } catch (error) {
      console.error("Failed to search patients:", error);
      if (current === request.current) setStatus("error");
    }
  };

  const addNew = (
    <button type="button" onClick={onAddNew} className="focus-ring flex items-center gap-1 self-start rounded text-sm font-semibold text-link outline-none hover:underline">
      <Plus className="size-4" aria-hidden="true" /> Add New Patient
    </button>
  );

  if (selectedName) {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex gap-2">
          <Input id={id} readOnly value={selectedName} className="bg-neutral-bg" />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              reset();
              onClear();
            }}
          >
            Change
          </Button>
        </div>
        {addNew}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <Input
          id={id}
          className="bg-neutral-bg"
          placeholder="Enter patient name"
          autoComplete="off"
          value={term}
          onChange={(e) => {
            onTermChange(e.target.value);
            reset();
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            void runSearch();
          }}
        />
        <Button type="button" variant="outline" loading={status === "loading"} disabled={!term.trim()} onClick={() => void runSearch()}>
          {status !== "loading" && <Search aria-hidden="true" />}
          Search
        </Button>
      </div>
      {status === "error" && (
        <p role="alert" className="text-sm text-critical-text">
          Patients could not be searched. Try again.
        </p>
      )}
      {results && results.length === 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          No patients found
        </p>
      )}
      {results && results.length > 0 && (
        <ul aria-label="Matching patients" className="max-h-52 overflow-y-auto rounded-lg border bg-popover p-1">
          {results.map((patient) => (
            <li key={patient.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(patient);
                  reset();
                }}
                className="focus-ring w-full break-words rounded px-2 py-1.5 text-left text-sm outline-none hover:bg-accent"
              >
                {patient.name}
                {showHospital && patient.hospital?.name && <span className="text-muted-foreground"> · {patient.hospital.name}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {addNew}
    </div>
  );
}
