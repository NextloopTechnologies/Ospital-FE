"use client";
import React, { useState } from "react";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "./ui/select";
import { Input } from "./ui/input";
import { Search } from "lucide-react";

type SelectComponentProps = {
  value: string;
  onValueChange: (value: string) => void;
  selectOption: string[];
  /** Name used for the search box ("Search TPA...") and as the placeholder when none is given. */
  label: string;
  placeholder?: string;
  Icon?: React.ComponentType<{ className?: string }>;
  searchable?: boolean;
  /** id of the trigger, so a <label htmlFor> can point at it. */
  id?: string;
  "aria-describedby"?: string;
  className?: string;
};

// Single-choice dropdown with optional search; styled by the shared Select trigger.
const SelectComponent = ({
  value,
  onValueChange,
  selectOption,
  label,
  placeholder,
  Icon,
  searchable = false,
  id,
  className,
  "aria-describedby": describedBy,
}: SelectComponentProps) => {
  const [search, setSearch] = useState("");

  const filtered = searchable
    ? selectOption.filter((opt) =>
        opt.toLowerCase().includes(search.toLowerCase())
      )
    : selectOption;

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        id={id}
        aria-describedby={describedBy}
        className={className ?? "w-full justify-between bg-neutral-bg text-foreground"}
      >
        <div className="flex gap-x-2 items-center">
          {Icon && <Icon className="w-5 h-5 text-primary" />}
          <SelectValue placeholder={placeholder ?? label} />
        </div>
      </SelectTrigger>
      <SelectContent>
        {searchable && (
          <div className="flex items-center px-2 pb-2 border-b">
            <Search size={16} className="mr-2 text-primary" aria-hidden="true" />
            <Input
              placeholder={`Search ${label}...`}
              aria-label={`Search ${label}`}
              className="h-8 border-none focus-visible:shadow-none shadow-none"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
            />
          </div>
        )}
        {filtered.length ? (
          filtered.map((opt) => (
            <SelectItem key={opt} value={opt}>
              {opt}
            </SelectItem>
          ))
        ) : (
          <p className="text-sm text-muted-foreground px-2 py-1">No results found</p>
        )}
      </SelectContent>
    </Select>
  );
};

export default SelectComponent;
