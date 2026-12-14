"use client";

import { useId, type Ref, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { FieldMessage, type TextFieldProps } from "./TextField";

export type TextAreaProps = {
  /** Forwarded to the <textarea> (React 19 ref-as-prop). */
  ref?: Ref<HTMLTextAreaElement>;
} & Pick<TextFieldProps, "label" | "hint" | "error" | "counter"> &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">;

// Figma message field (UI page, 707:3423): a TextField with several lines.
export function TextArea({
  label,
  hint,
  error,
  counter,
  placeholder,
  id,
  ...props
}: TextAreaProps) {
  const autoId = useId();
  const textAreaId = id ?? autoId;
  const messageId = `${textAreaId}-message`;

  return (
    <div className="flex w-full flex-col gap-2">
      <label htmlFor={textAreaId} className="text-th-h3 text-background-900">
        {label}
      </label>
      <div className="flex flex-col gap-1">
        {/* Same borders as TextField: sky while empty, navy when filled. */}
        <textarea
          id={textAreaId}
          placeholder={placeholder ?? " "}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={cn(
            "border-neon-navy bg-base-white text-input text-base-black placeholder:text-base-muted placeholder-shown:border-plain-sky focus:outline-neon-cyan h-33 w-full resize-none rounded-lg border px-4 py-3 outline-none focus:outline-2 focus:outline-offset-2",
            error &&
              "border-status-error placeholder-shown:border-status-error",
          )}
          {...props}
        />
        <FieldMessage
          id={messageId}
          hint={hint}
          error={error}
          counter={counter}
        />
      </div>
    </div>
  );
}
