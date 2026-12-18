"use client";

import { X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { TextArea } from "@/components/ui/TextArea";
import {
  useAdminPostMessage,
  useMessageTargets,
} from "@/hooks/useAdminMessages";
import { cn } from "@/lib/cn";
import {
  ALL_HOUSES_TARGET,
  ANNOUNCEMENT_CONTENT_MAX_LENGTH,
} from "@/types/message";
import { MessageDialog } from "../MessageDialog";
import { lengthLimit } from "../message-form";
import { AdminConfirmDialog } from "./AdminConfirmDialog";
import { HouseTargetSelector } from "./HouseTargetSelector";
import {
  houseTargets,
  targetLabel,
  toPostErrorMessage,
  validateAdminContent,
  type AdminNotice,
} from "./admin-message-format";
import { SECONDARY_BUTTON_STYLE } from "./admin-styles";

export type AdminAnnouncementComposerProps = {
  onClose: () => void;
  onNotify: (notice: AdminNotice) => void;
};

type FieldErrors = { target?: string; content?: string };

/**
 * Writes an announcement to one house, or to all of them. A broadcast asks
 * for confirmation first. A failed post keeps the form as typed.
 *
 * Announcements have no decoration: the Admin API takes only target and
 * content (IT-138), and they are not shown on the tree.
 */
export function AdminAnnouncementComposer({
  onClose,
  onNotify,
}: AdminAnnouncementComposerProps) {
  const [target, setTarget] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const targetsQuery = useMessageTargets();
  const { mutate, isPending } = useAdminPostMessage();
  // isPending updates a moment later, so a fast double tap would post twice.
  const isSendingRef = useRef(false);
  const houseCount = houseTargets(targetsQuery.data).length;

  function send(body: { target: string; content: string }) {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    setFormError(null);
    mutate(body, {
      onSuccess: () => {
        const where = targetLabel(body, targetsQuery.data);
        onNotify({ type: "success", message: `ส่งประกาศถึง${where}แล้ว` });
        onClose();
      },
      onError: (error) => {
        isSendingRef.current = false;
        const text = toPostErrorMessage(error);
        if (error.code === "NOT_FOUND") void targetsQuery.refetch();
        setFormError(text);
        setIsConfirming(false);
        onNotify({ type: "error", message: `ส่งประกาศไม่สำเร็จ: ${text}` });
      },
    });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const errors: FieldErrors = {};
    if (target === null) errors.target = "กรุณาเลือกบ้านที่จะส่งถึง";
    const contentError = validateAdminContent(
      content,
      ANNOUNCEMENT_CONTENT_MAX_LENGTH,
    );
    if (contentError) errors.content = contentError;
    setFieldErrors(errors);
    setFormError(null);
    if (errors.content) contentRef.current?.focus();
    if (target === null || contentError) return;

    if (target === ALL_HOUSES_TARGET) setIsConfirming(true);
    else send({ target, content });
  }

  return (
    <>
      <MessageDialog
        label="สร้างประกาศ"
        onClose={onClose}
        isBusy={isPending}
        hasBackdrop
        className="max-w-lg px-6"
      >
        <IconButton
          label="ปิด"
          icon={<X />}
          onClick={onClose}
          disabled={isPending}
          className="absolute top-1 right-1 z-1"
        />
        <form onSubmit={handleSubmit} noValidate className="flex flex-col">
          <h2 className="text-th-h2 text-background-900 pr-10">สร้างประกาศ</h2>
          <p className="text-body-sm text-background-900/60 mt-1">
            ผู้เข้าค่ายจะเห็นประกาศในหน้าต้นคริสต์มาส
          </p>

          <div className="mt-4">
            {targetsQuery.data ? (
              <HouseTargetSelector
                value={target}
                onChange={(value) => {
                  setTarget(value);
                  setFieldErrors((prev) => ({ ...prev, target: undefined }));
                }}
                targets={targetsQuery.data}
                error={fieldErrors.target}
                disabled={isPending}
              />
            ) : targetsQuery.isError ? (
              <div role="alert" className="flex items-center gap-3">
                <p className="text-button text-status-error">
                  โหลดรายชื่อบ้านไม่สำเร็จ
                </p>
                <Button size="sm" onClick={() => void targetsQuery.refetch()}>
                  ลองอีกครั้ง
                </Button>
              </div>
            ) : (
              <p className="text-body text-background-900/60">
                กำลังโหลดรายชื่อบ้าน…
              </p>
            )}
          </div>

          <div className="mt-4">
            <TextArea
              ref={contentRef}
              label="ข้อความประกาศ"
              hint="* ผู้เข้าค่ายจะเห็นเมื่อเปิดหรือรีเฟรชหน้าต้นคริสต์มาส"
              name="content"
              // No maxLength: the browser would silently cut a long paste.
              counter={
                lengthLimit(content, ANNOUNCEMENT_CONTENT_MAX_LENGTH).counter
              }
              value={content}
              disabled={isPending}
              onChange={(e) => {
                setContent(e.target.value);
                setFieldErrors((prev) => ({ ...prev, content: undefined }));
              }}
              error={fieldErrors.content}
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
              disabled={isPending || !targetsQuery.data}
              className="flex-1 px-3"
            >
              {isPending ? "กำลังส่ง…" : "ส่งประกาศ"}
            </Button>
          </div>
        </form>
      </MessageDialog>

      {isConfirming && (
        <AdminConfirmDialog
          title="ส่งประกาศถึงทุกบ้าน?"
          description={
            <>
              ผู้เข้าค่ายทั้ง {houseCount || 8} บ้านจะเห็นประกาศนี้
              <br />
              ตรวจสอบข้อความก่อนส่ง
            </>
          }
          confirmLabel="ยืนยันส่งทุกบ้าน"
          busyLabel="กำลังส่ง…"
          isBusy={isPending}
          onCancel={() => setIsConfirming(false)}
          onConfirm={() => send({ target: ALL_HOUSES_TARGET, content })}
        >
          <p className="bg-plain-sky/30 text-body text-base-black max-h-36 overflow-y-auto rounded-lg px-4 py-3 wrap-anywhere whitespace-pre-line">
            {content.trim()}
          </p>
        </AdminConfirmDialog>
      )}
    </>
  );
}
