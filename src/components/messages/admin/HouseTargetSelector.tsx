"use client";

import { Megaphone } from "lucide-react";
import { cn } from "@/lib/cn";
import { ALL_HOUSES_TARGET, type MessageTarget } from "@/types/message";
import { ALL_HOUSES_LABEL, houseTargets } from "./admin-message-format";

export type HouseTargetSelectorProps = {
  /** A house UUID, "all", or null while nothing is chosen. */
  value: string | null;
  onChange: (target: string) => void;
  targets: ReadonlyArray<MessageTarget>;
  error?: string;
  disabled?: boolean;
};

/**
 * Who gets an announcement: every house, or one of them. Radio chips, so
 * the choice is visible at a glance and arrow keys work.
 */
export function HouseTargetSelector({
  value,
  onChange,
  targets,
  error,
  disabled,
}: HouseTargetSelectorProps) {
  const options = [
    { id: ALL_HOUSES_TARGET, name: ALL_HOUSES_LABEL },
    ...houseTargets(targets),
  ];

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="text-th-h3 text-background-900 mb-2">ส่งถึง</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isAll = option.id === ALL_HOUSES_TARGET;
          const isChecked = option.id === value;
          return (
            <label
              key={option.id}
              className={cn(
                "text-button has-focus-visible:outline-neon-cyan flex h-10 cursor-pointer items-center gap-1 rounded-full border px-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2",
                isChecked
                  ? "border-neon-navy bg-neon-navy text-plain-cream"
                  : "border-plain-sky text-neon-navy bg-base-white",
                error && !isChecked && "border-status-error",
              )}
            >
              <input
                type="radio"
                name="announcement-target"
                value={option.id}
                checked={isChecked}
                onChange={() => onChange(option.id)}
                className="sr-only"
              />
              {isAll && <Megaphone aria-hidden className="size-4" />}
              {option.name}
            </label>
          );
        })}
      </div>
      {error && <p className="text-button text-status-error">{error}</p>}
    </fieldset>
  );
}
