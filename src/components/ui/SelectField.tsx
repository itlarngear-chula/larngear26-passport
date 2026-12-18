"use client";

import { ChevronDown } from "lucide-react";
import { useId, type Ref, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type SelectOption = { value: string; label: string };

// Same frame as TextField (label, 48px field, hint below). A native
// <select>, so phones open their own picker and screen readers know it.
export type SelectFieldProps = {
  label: string;
  options: ReadonlyArray<SelectOption>;
  /** Shown, and disabled, while nothing is chosen (value ""). */
  placeholder: string;
  hint?: string;
  error?: string;
  value: string;
  ref?: Ref<HTMLSelectElement>;
} & Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "className" | "value" | "multiple" | "children"
>;

export function SelectField({
  label,
  options,
  placeholder,
  hint,
  error,
  value,
  id,
  ...props
}: SelectFieldProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const messageId = `${selectId}-message`;
  const message = error ?? hint;
  const empty = value === "";

  return (
    <div className="flex w-full flex-col gap-2">
      <label htmlFor={selectId} className="text-th-h3 text-background-900">
        {label}
      </label>
      <div className="flex flex-col gap-1">
        {/* Empty: sky border and muted text; chosen: navy (as TextField). */}
        <div
          className={cn(
            "bg-base-white focus-within:outline-neon-cyan relative flex h-12 items-center rounded-lg border focus-within:outline-2 focus-within:outline-offset-2",
            empty ? "border-plain-sky" : "border-neon-navy",
            error && "border-status-error",
          )}
        >
          <select
            id={selectId}
            value={value}
            aria-invalid={error ? true : undefined}
            aria-describedby={message ? messageId : undefined}
            className={cn(
              "text-input h-full w-full min-w-0 appearance-none truncate bg-transparent pr-12 pl-4 outline-none",
              empty ? "text-base-muted" : "text-base-black",
            )}
            {...props}
          >
            <option value="" disabled>
              {placeholder}
            </option>
            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                className="text-base-black"
              >
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="text-background-400 pointer-events-none absolute right-4 size-6"
          />
        </div>
        {message && (
          <p
            id={messageId}
            className={cn(
              "text-button",
              error ? "text-status-error" : "text-background-900/60",
            )}
          >
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
