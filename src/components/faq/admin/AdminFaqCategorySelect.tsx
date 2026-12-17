"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";
import type { AdminFaqCategory } from "@/types/faq";
import { FIELD_STYLE } from "./admin-faq-styles";

export type AdminFaqCategorySelectProps = {
  categories: ReadonlyArray<AdminFaqCategory>;
  /** "" while nothing is chosen. */
  value: string;
  onChange: (categoryId: string) => void;
  error?: string;
  disabled?: boolean;
};

export function AdminFaqCategorySelect({
  categories,
  value,
  onChange,
  error,
  disabled,
}: AdminFaqCategorySelectProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-th-h3">
        หมวดหมู่
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={cn(FIELD_STYLE, "h-12")}
      >
        <option value="" disabled>
          เลือกหมวดหมู่
        </option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
      {error && (
        <p id={`${id}-error`} className="text-button text-status-error">
          {error}
        </p>
      )}
    </div>
  );
}
