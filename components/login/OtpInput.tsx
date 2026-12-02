"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  label: string;
};

const toCells = (value: string, length: number) =>
  Array.from({ length }, (_, i) => value[i] ?? "");

// Single-digit boxes. Each box owns its digit, so editing one box never moves
// the others. Supports paste, backspace and arrow keys.
export default function OtpInput({
  value,
  onChange,
  length = 6,
  disabled,
  invalid,
  autoFocus,
  label,
}: Props) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const [cells, setCells] = useState<string[]>(() => toCells(value, length));

  // Follow outside changes (e.g. the parent clears the code after a resend).
  useEffect(() => {
    if (value !== cells.join("")) setCells(toCells(value, length));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, length]);

  const focusAt = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const commit = (next: string[]) => {
    setCells(next);
    onChange(next.join(""));
  };

  const fillFrom = (index: number, input: string) => {
    const digits = input.replace(/\D/g, "").slice(0, length - index);
    if (!digits) return;
    const next = [...cells];
    digits.split("").forEach((d, k) => (next[index + k] = d));
    commit(next);
    focusAt(index + digits.length);
  };

  return (
    <div role="group" aria-label={label} className="flex justify-center gap-2 sm:gap-3">
      {cells.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={digit}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={autoFocus && i === 0}
          disabled={disabled}
          aria-label={`${label} ${i + 1}`}
          aria-invalid={invalid}
          maxLength={length}
          onChange={(e) => {
            const typed = e.target.value.replace(/\D/g, "");
            if (!typed) {
              // Box emptied (e.g. cut or select-all delete): clear only this box.
              if (digit) commit(cells.map((c, k) => (k === i ? "" : c)));
              return;
            }
            // Typing over a filled box gives "old+new": keep the new digit only.
            if (typed.length > 1 && digit && typed.startsWith(digit)) {
              fillFrom(i, typed.slice(digit.length, digit.length + 1));
            } else {
              fillFrom(i, typed);
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            fillFrom(i, e.clipboardData.getData("text"));
          }}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              if (digit) {
                commit(cells.map((c, k) => (k === i ? "" : c)));
              } else if (i > 0) {
                commit(cells.map((c, k) => (k === i - 1 ? "" : c)));
                focusAt(i - 1);
              }
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              focusAt(i - 1);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              focusAt(i + 1);
            }
          }}
          className={`h-12 w-10 sm:h-14 sm:w-14 rounded-md border bg-white text-center text-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#05697F]/40 disabled:opacity-60 ${
            invalid ? "border-red-400" : "border-gray-200"
          }`}
        />
      ))}
    </div>
  );
}
