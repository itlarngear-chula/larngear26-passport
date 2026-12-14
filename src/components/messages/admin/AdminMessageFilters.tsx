"use client";

import { useId } from "react";
import type { AdminMessageFilters as Filters } from "@/hooks/useAdminMessages";
import {
  ALL_HOUSES_TARGET,
  type AdminMessageKind,
  type MessageTarget,
} from "@/types/message";
import { houseTargets } from "./admin-message-format";
import { SELECT_STYLE } from "./admin-styles";

export type AdminMessageFiltersProps = {
  value: Filters;
  onChange: (value: Filters) => void;
  targets: ReadonlyArray<MessageTarget> | undefined;
};

/** Value of the "everything" option; the filter itself uses null. */
const ANY = "";

const KIND_OPTIONS: Array<{
  value: AdminMessageKind | typeof ANY;
  label: string;
}> = [
  { value: ANY, label: "ทุกประเภท" },
  { value: "message", label: "ของตกแต่งบนต้นไม้" },
  { value: "announcement", label: "ประกาศ" },
];

/** House, kind, and whether to show deleted messages. */
export function AdminMessageFilters({
  value,
  onChange,
  targets,
}: AdminMessageFiltersProps) {
  const id = useId();
  const houses = houseTargets(targets);

  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-3 @lg:grid-cols-2">
        <label className="flex flex-col gap-1" htmlFor={`${id}-target`}>
          <span className="text-button text-background-900">บ้าน</span>
          <select
            id={`${id}-target`}
            className={SELECT_STYLE}
            value={value.target ?? ANY}
            onChange={(e) =>
              onChange({ ...value, target: e.target.value || null })
            }
          >
            <option value={ANY}>ทั้งหมด</option>
            <option value={ALL_HOUSES_TARGET}>ประกาศถึงทุกบ้าน</option>
            {houses.map((house) => (
              <option key={house.id} value={house.id}>
                {house.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1" htmlFor={`${id}-kind`}>
          <span className="text-button text-background-900">ประเภท</span>
          <select
            id={`${id}-kind`}
            className={SELECT_STYLE}
            value={value.kind ?? ANY}
            onChange={(e) =>
              onChange({
                ...value,
                kind: (e.target.value || null) as AdminMessageKind | null,
              })
            }
          >
            {KIND_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="text-button text-background-900 flex w-fit cursor-pointer items-center gap-2 py-1">
        <input
          type="checkbox"
          checked={value.includeDeleted}
          onChange={(e) =>
            onChange({ ...value, includeDeleted: e.target.checked })
          }
          className="accent-neon-navy size-4"
        />
        แสดงข้อความที่ลบแล้ว
      </label>

      {value.target !== null && (
        <p className="text-body-sm text-background-900/60">
          ของตกแต่งบนต้นคริสต์มาสเป็นของทั้งค่าย ไม่แยกบ้าน
          จึงแสดงเฉพาะเมื่อเลือกบ้าน &quot;ทั้งหมด&quot;
        </p>
      )}
    </div>
  );
}
