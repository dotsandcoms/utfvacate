"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export default function DepartmentMultiSelect({
  departments,
  value,
  onChange,
  disabled = false,
  required = false,
  id,
  labelledBy,
}: {
  departments: string[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  labelledBy?: string;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selected = new Set(value);
  const allSelected = departments.length > 0 && departments.every((department) => selected.has(department));
  const summary = !departments.length
    ? "No departments available"
    : allSelected
      ? "All departments"
      : value.length === 0
        ? "Select departments"
        : value.length <= 2
          ? value.join(", ")
          : `${value[0]} +${value.length - 1} more`;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const toggle = (department: string) => {
    if (selected.has(department)) onChange(value.filter((entry) => entry !== department));
    else onChange([...value, department].sort((a, b) => a.localeCompare(b)));
  };

  const toggleAll = () => {
    onChange(allSelected ? [] : [...departments]);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled || departments.length === 0}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelledBy}
        aria-required={required || undefined}
        onClick={() => setOpen((current) => !current)}
        className="input-base mt-1.5 flex w-full items-center justify-between gap-2 px-3 py-2 text-left disabled:opacity-40"
      >
        <span className={`min-w-0 flex-1 truncate ${value.length || allSelected ? "text-ink-900" : "text-slate-500"}`}>
          {summary}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && !disabled && departments.length > 0 && (
        <div
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
        >
          <button
            type="button"
            role="option"
            aria-selected={allSelected}
            onClick={toggleAll}
            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium ${allSelected ? "bg-brand-600 text-white" : "text-ink-900 hover:bg-slate-50"}`}
          >
            <span className={`inline-flex h-4 w-4 items-center justify-center rounded border ${allSelected ? "border-white/80 bg-white text-brand-700" : "border-slate-300 bg-white"}`}>
              {allSelected && <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />}
            </span>
            All departments
          </button>
          <div className="my-1 border-t border-slate-100" />
          {departments.map((department) => {
            const checked = selected.has(department);
            return (
              <button
                key={department}
                type="button"
                role="option"
                aria-selected={checked}
                onClick={() => toggle(department)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm ${checked ? "bg-brand-50 text-ink-900" : "text-ink-900 hover:bg-slate-50"}`}
              >
                <span className={`inline-flex h-4 w-4 items-center justify-center rounded border ${checked ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white"}`}>
                  {checked && <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />}
                </span>
                <span className="truncate">{department}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
