import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

// Rounded search box with the teal magnifier, used above every list table.
export function SearchInput({
  value,
  onChange,
  placeholder = "Search here",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <Input
        placeholder={placeholder}
        className="pl-10 w-full min-w-[200px] md:w-60 xl:w-72 bg-white rounded-lg"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <Search className="absolute left-3 top-2.5 size-4 text-[var(--brand-primary)]" aria-hidden />
    </div>
  );
}
