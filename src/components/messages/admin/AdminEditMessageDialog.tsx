"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/TextArea";
import { useAdminEditMessage } from "@/hooks/useAdminMessages";
import { cn } from "@/lib/cn";
import type { AdminMessage } from "@/types/message";
import { MessageDialog } from "../MessageDialog";
import { lengthLimit } from "../message-form";
import {
  contentLimit,
  toAdminErrorMessage,
  validateAdminContent,
  type AdminNotice,
} from "./admin-message-format";
import { SECONDARY_BUTTON_STYLE } from "./admin-styles";

export type AdminEditMessageDialogProps = {
  message: AdminMessage;
  onClose: () => void;
  onNotify: (notice: AdminNotice) => void;
};

/**
 * Changes the text of a decoration or an announcement. A failed save keeps
 * the dialog open with the text as typed.
 */
export function AdminEditMessageDialog({
  message,
  onClose,
  onNotify,
}: AdminEditMessageDialogProps) {
  const [content, setContent] = useState(message.content);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const { mutate, isPending } = useAdminEditMessage();
  const max = contentLimit(message);
  const isUnchanged = content.trim() === message.content;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isPending) return;
    const invalid = validateAdminContent(content, max);
    setFieldError(invalid);
    setFormError(null);
    if (invalid) return contentRef.current?.focus();
    mutate(
      { id: message.id, content },
      {
        onSuccess: () => {
          onNotify({ type: "success", message: "แก้ไขข้อความแล้ว" });
          onClose();
        },
        onError: (failure) => {
          const text = toAdminErrorMessage(failure);
          setFormError(text);
          onNotify({ type: "error", message: `แก้ไขไม่สำเร็จ: ${text}` });
        },
      },
    );
  }

  return (
    <MessageDialog
      label="แก้ไขข้อความ"
      onClose={onClose}
      isBusy={isPending}
      hasBackdrop
      className="max-w-md px-6"
    >
      <form onSubmit={handleSubmit} noValidate>
        <h2 className="text-th-h2 text-background-900">แก้ไขข้อความ</h2>
        <p className="text-body-sm text-background-900/60 mt-1">
          โดย {message.author.displayName}
        </p>
        <div className="mt-4">
          <TextArea
            ref={contentRef}
            label="ข้อความ"
            name="content"
            // No maxLength: the browser would silently cut a long paste.
            counter={lengthLimit(content, max).counter}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setFieldError(null);
            }}
            error={fieldError ?? undefined}
          />
        </div>
        {formError && (
          <p role="alert" className="text-button text-status-error mt-4">
            {formError}
          </p>
        )}
        <div className="mt-5 flex gap-3">
          <Button
            size="md"
            disabled={isPending}
            onClick={onClose}
            className={cn(SECONDARY_BUTTON_STYLE, "flex-1 px-3")}
          >
            ยกเลิก
          </Button>
          <Button
            type="submit"
            size="md"
            disabled={isPending || isUnchanged}
            className="flex-1 px-3"
          >
            {isPending ? "กำลังบันทึก…" : "บันทึก"}
          </Button>
        </div>
      </form>
    </MessageDialog>
  );
}
