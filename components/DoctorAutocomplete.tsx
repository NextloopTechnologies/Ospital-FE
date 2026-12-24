"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { matchDoctors } from "@/lib/doctorSuggestions";
import { getDoctorNames } from "@/services/doctors";
import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<"input">, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  /** suggestions are limited to this hospital's claims (admins) */
  hospitalId?: string;
  loadNames?: (hospitalId?: string) => Promise<string[]>;
};

/** A text box that suggests doctor names while typing. A name that is not suggested can still be typed. */
export default function DoctorAutocomplete({ value, onChange, hospitalId, loadNames = getDoctorNames, className, ...props }: Props) {
  const [names, setNames] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const request = useRef(0);
  const listId = `${props.id ?? "doctor"}-suggestions`;

  // another hospital has other doctors
  useEffect(() => {
    request.current++;
    setNames([]);
    setStatus("idle");
  }, [hospitalId]);

  // the list is read once, when first needed, and filtered here, so typing does not call the server
  const load = async () => {
    if (status === "loading" || status === "ready") return;
    const current = ++request.current;
    setStatus("loading");
    try {
      const result = await loadNames(hospitalId);
      if (current !== request.current) return;
      setNames(result);
      setStatus("ready");
    } catch (error) {
      console.error("Failed to fetch doctor names:", error);
      if (current === request.current) setStatus("error");
    }
  };

  const matches = matchDoctors(names, value);
  const typed = value.trim().replace(/^dr\b\.?/i, "").trim() !== "";
  const exact = names.some((name) => name === value);
  const showPanel = open && typed && !exact && status !== "idle";

  const choose = (name: string) => {
    onChange(name);
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") return setOpen(false);
    if (!showPanel || matches.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i < 0 && step < 0 ? matches.length - 1 : (i + step + matches.length) % matches.length));
    } else if (event.key === "Enter" && matches[active]) {
      event.preventDefault();
      choose(matches[active]);
    }
  };

  return (
    <div className="relative">
      <Input
        {...props}
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showPanel && matches[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        className={cn("pr-9", className)}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(-1);
          void load();
        }}
        onFocus={() => {
          setOpen(true);
          void load();
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {typed && (
        <button
          type="button"
          aria-label="Clear doctor name"
          onClick={() => choose("")}
          className="focus-ring absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground outline-none hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
      {showPanel && (
        <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border bg-popover p-1 text-sm shadow-overlay">
          {status === "loading" && <p role="status" className="px-2 py-1.5 text-muted-foreground">Loading doctors...</p>}
          {status === "error" && <p role="status" className="px-2 py-1.5 text-muted-foreground">Suggestions could not be loaded. Type the name.</p>}
          {status === "ready" && matches.length === 0 && <p role="status" className="px-2 py-1.5 text-muted-foreground">No matching doctor. The typed name is used.</p>}
          <ul id={listId} role="listbox" aria-label="Doctor suggestions">
            {matches.map((name, index) => (
              <li
                key={name}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                // keeps the focus in the box, so the list is still there when the click lands
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(name)}
                className={cn("cursor-pointer break-words rounded px-2 py-1.5 hover:bg-accent", index === active && "bg-accent")}
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
