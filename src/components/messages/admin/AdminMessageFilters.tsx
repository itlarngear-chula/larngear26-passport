"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { AdminMessageFilters as Filters } from "@/hooks/useAdminMessages";
import {
  ALL_HOUSES_TARGET,
  type AdminMessageKind,
  type MessageTarget,
} from "@/types/message";
import { houseTargets } from "./admin-message-format";

export type AdminMessageFiltersProps = {
  value: Filters;
  onChange: (value: Filters) => void;
  targets: ReadonlyArray<MessageTarget> | undefined;
};

/** Value of the "everything" option; the filter itself uses null. */
const ANY = "";

type SelectOption = {
  value: string;
  label: string;
};

const KIND_OPTIONS: Array<SelectOption> = [
  { value: ANY, label: "ทุกประเภท" },
  { value: "message", label: "ของตกแต่งบนต้นไม้" },
  { value: "announcement", label: "ประกาศ" },
];

function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: ReadonlyArray<SelectOption>;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const selected =
    options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-xs font-semibold text-[var(--admin-ink-secondary,#475569)]"
      >
        {label}
      </label>

      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-[var(--admin-surface,#ffffff)] px-3.5 text-left text-sm font-medium text-[var(--admin-ink,#081738)] transition focus-visible:outline-2 focus-visible:outline-[var(--admin-primary,#444594)] ${
          open
            ? "border-[var(--admin-primary,#444594)] ring-2 ring-[var(--admin-focus-ring,rgba(68,69,148,0.2))]"
            : "border-[var(--admin-border-strong,#dcdad0)] hover:border-[var(--admin-primary-border,#c7cbef)]"
        }`}
      >
        <span className="truncate">{selected?.label ?? "ทั้งหมด"}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-[var(--admin-ink-muted,#64748b)] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-label={label}
          className="absolute top-full right-0 left-0 z-40 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[var(--admin-border,#e5e3d8)] bg-[var(--admin-surface,#ffffff)] p-1.5 shadow-lg"
        >
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={option.value || "__any__"} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                    active
                      ? "bg-[var(--admin-primary-soft,#eef0ff)] font-semibold text-[var(--admin-primary,#444594)]"
                      : "text-[var(--admin-ink,#081738)] hover:bg-[var(--admin-surface-hover,#f3f2eb)]"
                  }`}
                >
                  <span className="truncate">{option.label}</span>
                  {active ? (
                    <Check aria-hidden="true" className="h-4 w-4 shrink-0" />
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

/** House, kind, and whether to show deleted messages. */
export function AdminMessageFilters({
  value,
  onChange,
  targets,
}: AdminMessageFiltersProps) {
  const houses = houseTargets(targets);

  const targetOptions: Array<SelectOption> = [
    { value: ANY, label: "ทั้งหมด" },
    { value: ALL_HOUSES_TARGET, label: "ประกาศถึงทุกบ้าน" },
    ...houses.map((house) => ({
      value: house.id,
      label: house.name,
    })),
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 @lg:grid-cols-2">
        <FilterDropdown
          label="บ้าน"
          value={value.target ?? ANY}
          options={targetOptions}
          onChange={(next) => onChange({ ...value, target: next || null })}
        />

        <FilterDropdown
          label="ประเภท"
          value={value.kind ?? ANY}
          options={KIND_OPTIONS}
          onChange={(next) =>
            onChange({
              ...value,
              kind: (next || null) as AdminMessageKind | null,
            })
          }
        />
      </div>

      <label className="flex w-fit cursor-pointer items-center gap-2 py-0.5 text-sm font-medium text-[var(--admin-ink-secondary,#475569)]">
        <input
          type="checkbox"
          checked={value.includeDeleted}
          onChange={(e) =>
            onChange({ ...value, includeDeleted: e.target.checked })
          }
          className="h-4 w-4 rounded accent-[var(--admin-primary,#444594)]"
        />
        แสดงข้อความที่ลบแล้ว
      </label>

      {value.target !== null && (
        <p className="rounded-lg border border-[var(--admin-info-border,#c7d2fe)] bg-[var(--admin-info-soft,#eef2ff)] px-3 py-2 text-xs text-[var(--admin-info,#3f3f95)]">
          ของตกแต่งบนต้นคริสต์มาสเป็นของทั้งค่าย ไม่แยกบ้าน
          จึงแสดงเฉพาะเมื่อเลือกบ้าน &quot;ทั้งหมด&quot;
        </p>
      )}
    </div>
  );
}
