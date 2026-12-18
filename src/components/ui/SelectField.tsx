"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { cn } from "@/lib/cn";
import {
  FIELD_ERROR_STYLES,
  FIELD_LABEL_STYLES,
  type FieldTone,
} from "./TextField";

export type SelectOption = { value: string; label: string };

// Figma (UXUI-02 setup): same frame as TextField (label, 48px field, hint
// below), with the list opening under the field and the chosen option in
// navy. A select-only combobox (WAI-ARIA APG): focus stays on the field and
// arrow keys move through the list.
export type SelectFieldProps = {
  label: string;
  /** "dark" for navy backgrounds. */
  tone?: FieldTone;
  options: ReadonlyArray<SelectOption>;
  value: string;
  onChange: (value: string) => void;
  /** Shown while `value` matches no option. */
  placeholder?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  id?: string;
  /** For focusing the field from a form's error handling. */
  "data-field"?: string;
  ref?: Ref<HTMLDivElement>;
};

export function SelectField({
  label,
  tone = "light",
  options,
  value,
  onChange,
  placeholder = "",
  hint,
  error,
  disabled = false,
  id,
  "data-field": dataField,
  ref,
}: SelectFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const labelId = `${fieldId}-label`;
  const listId = `${fieldId}-list`;
  const messageId = `${fieldId}-message`;
  const optionId = (i: number) => `${fieldId}-option-${i}`;
  const message = error ?? hint;
  const isDark = tone === "dark";

  const selectedIndex = options.findIndex((o) => o.value === value);
  const [openState, setOpen] = useState(false);
  // Disabling (e.g. while a form saves) closes the list.
  const open = openState && !disabled;
  const [active, setActive] = useState(Math.max(selectedIndex, 0));
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  function show() {
    if (disabled) return;
    setActive(Math.max(selectedIndex, 0));
    setOpen(true);
  }

  function choose(index: number) {
    const option = options[index];
    if (option) onChange(option.value);
    setOpen(false);
  }

  // Close when the pointer goes down anywhere else.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Show the whole list when it opens, e.g. past the end of a short dialog.
  useEffect(() => {
    if (open) listRef.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  // Keep the active option in view while moving with the keyboard.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`#${CSS.escape(optionId(active))}`)
      ?.scrollIntoView({ block: "nearest" });
    // optionId only depends on fieldId, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    const last = options.length - 1;
    const move = (index: number) => {
      e.preventDefault();
      if (!open) return show();
      setActive(Math.min(Math.max(index, 0), last));
    };

    switch (e.key) {
      case "ArrowDown":
        return move(active + 1);
      case "ArrowUp":
        return move(active - 1);
      case "Home":
        return move(0);
      case "End":
        return move(last);
      case "PageDown":
        return move(active + 5);
      case "PageUp":
        return move(active - 5);
      case "Enter":
      case " ":
        e.preventDefault();
        return open ? choose(active) : show();
      case "Escape":
        if (open) {
          e.preventDefault();
          setOpen(false);
        }
        return;
      case "Tab":
        if (open) choose(active);
        return;
    }
  }

  const selected = options[selectedIndex];

  return (
    <div ref={rootRef} className="flex w-full flex-col gap-2">
      {/* A <label> can't point at a div; clicking it focuses the field. */}
      <span
        id={labelId}
        className={FIELD_LABEL_STYLES[tone]}
        onClick={() => document.getElementById(fieldId)?.focus()}
      >
        {label}
      </span>
      <div className="flex flex-col gap-1">
        <div className="relative">
          <div
            ref={ref}
            id={fieldId}
            role="combobox"
            tabIndex={disabled ? -1 : 0}
            data-field={dataField}
            aria-labelledby={labelId}
            aria-controls={listId}
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-activedescendant={open ? optionId(active) : undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={message ? messageId : undefined}
            aria-disabled={disabled || undefined}
            onClick={() => (open ? setOpen(false) : show())}
            onKeyDown={onKeyDown}
            className={cn(
              "bg-base-white focus-visible:outline-neon-cyan flex h-12 cursor-pointer items-center gap-2 rounded-lg border px-4 outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2",
              selected ? "border-neon-navy" : "border-plain-sky",
              isDark && "border-background-400 bg-background-900",
              error && "border-status-error",
              disabled && "cursor-default opacity-50",
            )}
          >
            <span
              className={cn(
                "text-input min-w-0 flex-1 truncate",
                selected ? "text-base-black" : "text-base-muted",
                isDark && selected && "text-base-white",
              )}
            >
              {selected?.label ?? placeholder}
            </span>
            {open ? (
              <ChevronUp
                aria-hidden
                className={cn(
                  "text-neon-navy size-6 shrink-0",
                  isDark && "text-plain-sky",
                )}
              />
            ) : (
              <ChevronDown
                aria-hidden
                className={cn(
                  "text-neon-navy size-6 shrink-0",
                  isDark && "text-plain-sky",
                )}
              />
            )}
          </div>

          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-labelledby={labelId}
            hidden={!open}
            // Above what follows the field (e.g. a submit button).
            className={cn(
              "border-neon-navy bg-base-white absolute inset-x-0 top-full z-20 mt-2 max-h-60 overflow-y-auto rounded-lg border shadow-lg",
              isDark && "border-background-400 bg-background-900",
            )}
          >
            {options.map((option, i) => {
              const isSelected = i === selectedIndex;
              return (
                <li
                  key={option.value}
                  id={optionId(i)}
                  role="option"
                  aria-selected={isSelected}
                  // Keep focus on the field: no blur before the click lands.
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => choose(i)}
                  onPointerMove={() => setActive(i)}
                  className={cn(
                    "text-input flex min-h-12 cursor-pointer items-center px-4 py-2",
                    isSelected
                      ? "bg-background-700 text-base-white"
                      : "text-base-black",
                    isDark && !isSelected && "text-base-white",
                    i === active &&
                      !isSelected &&
                      "bg-plain-sky/40 outline-neon-navy outline-1 -outline-offset-1",
                    isDark &&
                      i === active &&
                      !isSelected &&
                      "bg-plain-sky/20 outline-plain-sky",
                    i === active &&
                      isSelected &&
                      "underline underline-offset-4",
                  )}
                >
                  {option.label}
                </li>
              );
            })}
          </ul>
        </div>

        {message && (
          <p
            id={messageId}
            className={cn(
              "text-button",
              error ? FIELD_ERROR_STYLES[tone] : "text-background-900/60",
              isDark && "text-caption",
              isDark && !error && "text-plain-blush",
            )}
          >
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
