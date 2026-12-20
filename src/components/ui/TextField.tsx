"use client";

import { Eye, EyeClosed, X } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type Ref } from "react";
import { cn } from "@/lib/cn";

// Figma "Frame 7" + "Text Field" (UI page, 210:335 / 204:1447):
// label, 48px field, hint below. Error text replaces the hint.
// Dark tone: "Edit Popup" (UI page, 1076:2239).
export type FieldTone = "light" | "dark";

export type TextFieldProps = {
  label: string;
  /** "dark" for navy backgrounds. */
  tone?: FieldTone;
  hint?: string;
  error?: string;
  /** Shown to the right of the hint, e.g. the characters left, or "67/150". */
  counter?: number | string;
  /** Shows the clear (x) button while the field has a value. */
  onClear?: () => void;
  /** Forwarded to the <input> (React 19 ref-as-prop). */
  ref?: Ref<HTMLInputElement>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "className">;

/** Label style per tone, shared with TextArea and SelectField. */
export const FIELD_LABEL_STYLES: Record<FieldTone, string> = {
  light: "text-th-h3 text-background-900",
  dark: "text-body text-plain-cream",
};

export function TextField({
  label,
  tone = "light",
  hint,
  error,
  counter,
  onClear,
  type = "text",
  placeholder,
  id,
  value,
  ...props
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const message = error ?? hint;
  const isPassword = type === "password";
  const [showPassword, setShowPassword] = useState(false);
  const hasValue = value !== undefined && value !== "";
  const isDark = tone === "dark";

  return (
    <div className="flex w-full flex-col gap-2">
      <label htmlFor={inputId} className={FIELD_LABEL_STYLES[tone]}>
        {label}
      </label>
      <div className="flex flex-col gap-1">
        {/* Empty field: sky border; filled: navy (Figma Placeholder vs Input). */}
        <div
          className={cn(
            "border-neon-navy bg-base-white focus-within:outline-neon-cyan has-[input:placeholder-shown]:border-plain-sky flex h-12 items-center gap-2 rounded-lg border px-4 focus-within:outline-2 focus-within:outline-offset-2",
            isDark &&
              "border-neon-cyan bg-background-900 has-[input:placeholder-shown]:border-background-400",
            error &&
              "border-status-error has-[input:placeholder-shown]:border-status-error",
          )}
        >
          <input
            id={inputId}
            type={isPassword && showPassword ? "text" : type}
            // placeholder-shown only matches with a placeholder; " " keeps it working.
            placeholder={placeholder ?? " "}
            value={value}
            aria-invalid={error ? true : undefined}
            aria-describedby={message ? messageId : undefined}
            className={cn(
              "text-input text-base-black placeholder:text-base-muted min-w-0 flex-1 bg-transparent outline-none",
              // The default highlight can hardly be seen on navy.
              isDark &&
                "text-base-white selection:bg-plain-lavender selection:text-neon-navy",
            )}
            {...props}
          />
          {onClear && hasValue && !isPassword && (
            <button
              type="button"
              aria-label="ล้างข้อความ"
              onClick={onClear}
              className="flex size-6 shrink-0 items-center justify-center"
            >
              <span
                className={cn(
                  "bg-background-400 text-base-white flex size-4 items-center justify-center rounded-full",
                  isDark && "bg-plain-sky text-background-900",
                )}
              >
                <X className="size-3" aria-hidden />
              </span>
            </button>
          )}
          {isPassword && (
            <button
              type="button"
              aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((shown) => !shown)}
              className="text-background-400 shrink-0"
            >
              {/* Figma: eye-closed while the text is visible, eye while hidden. */}
              {showPassword ? (
                <EyeClosed className="size-6" aria-hidden />
              ) : (
                <Eye className="size-6" aria-hidden />
              )}
            </button>
          )}
        </div>
        <FieldMessage
          id={messageId}
          hint={hint}
          error={error}
          counter={counter}
          tone={tone}
        />
      </div>
    </div>
  );
}

type FieldMessageProps = Pick<
  TextFieldProps,
  "hint" | "error" | "counter" | "tone"
> & {
  id: string;
};

/** Error text per tone: status-error is too dark to read on navy. */
export const FIELD_ERROR_STYLES: Record<FieldTone, string> = {
  light: "text-status-error",
  dark: "text-plain-pink",
};

/** The line under a field, shared with TextArea: error or hint, and counter. */
export function FieldMessage({
  id,
  hint,
  error,
  counter,
  tone = "light",
}: FieldMessageProps) {
  const message = error ?? hint;
  if (!message && counter === undefined) return null;

  return (
    <div
      className={cn(
        "text-button text-background-900/60 flex gap-3",
        tone === "dark" && "text-caption text-plain-blush",
      )}
    >
      {message && (
        <p id={id} className={cn(error && FIELD_ERROR_STYLES[tone])}>
          {message}
        </p>
      )}
      {counter !== undefined && <span className="ml-auto">{counter}</span>}
    </div>
  );
}
