"use client";

import { useId } from "react";
import { ChevronDown } from "lucide-react";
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

/**
 * Native <select> drawn like the Admin inputs. Native keeps full keyboard,
 * screen reader and mobile picker support for free.
 */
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

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-xs font-semibold text-[var(--admin-ink-secondary,#475569)]"
      >
        {label}
      </label>

      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-full cursor-pointer appearance-none truncate rounded-xl border border-[var(--admin-border-strong,#dcdad0)] bg-[var(--admin-surface,#ffffff)] pr-10 pl-3.5 text-sm font-medium text-[var(--admin-ink,#081738)] transition hover:border-[var(--admin-primary-border,#c7cbef)] focus-visible:border-[var(--admin-primary,#444594)] focus-visible:ring-2 focus-visible:ring-[var(--admin-focus-ring,rgba(68,69,148,0.2))] focus-visible:outline-none"
        >
          {options.map((option) => (
            <option key={option.value || "__any__"} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--admin-ink-muted,#64748b)]"
        />
      </div>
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
