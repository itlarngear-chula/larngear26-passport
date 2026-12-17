"use client";

import { useId, useState } from "react";
import { FaqItem } from "@/components/faq/FaqItem";
import { TextField } from "@/components/ui/TextField";
import { FAQ_RULES } from "@/config/faq-rules";
import { useAdminCreateFaq, useAdminUpdateFaq } from "@/hooks/useAdminFaq";
import { cn } from "@/lib/cn";
import type { AdminFaqCategory, AdminFaqItem } from "@/types/faq";
import { AdminFaqCategorySelect } from "./AdminFaqCategorySelect";
import { AdminFaqDialog } from "./AdminFaqDialog";
import {
  adminErrorMessage,
  changedFields,
  normalizeText,
  serverFieldErrors,
  validateFaq,
  type AdminFaqNotify,
  type FaqDraft,
} from "./admin-faq-form";
import { FIELD_STYLE } from "./admin-faq-styles";

export type AdminFaqFormDialogProps = {
  /** The FAQ to edit; omit to write a new one. */
  faq?: AdminFaqItem;
  /** Categories that are not deleted. */
  categories: ReadonlyArray<AdminFaqCategory>;
  /** Category chosen at first for a new FAQ. */
  defaultCategoryId?: string;
  onClose: () => void;
  notify: AdminFaqNotify;
};

export function AdminFaqFormDialog({
  faq,
  categories,
  defaultCategoryId = "",
  onClose,
  notify,
}: AdminFaqFormDialogProps) {
  const [initial] = useState<FaqDraft>(() => ({
    categoryId: faq?.categoryId ?? defaultCategoryId,
    question: faq?.question ?? "",
    answer: faq?.answer ?? "",
    // Same default as the API: a new FAQ stays hidden until it is published.
    isPublished: faq?.isPublished ?? false,
  }));
  const [draft, setDraft] = useState(initial);
  const [wasSubmitted, setWasSubmitted] = useState(false);
  const answerId = useId();
  const create = useAdminCreateFaq();
  const update = useAdminUpdateFaq();
  const mutation = faq ? update : create;

  const isDirty = (Object.keys(initial) as Array<keyof FaqDraft>).some(
    (key) => draft[key] !== initial[key],
  );
  const serverErrors = serverFieldErrors(mutation.error);
  const errors = {
    ...serverErrors,
    ...(wasSubmitted && validateFaq(draft)),
  };
  const hasFieldError = Boolean(
    serverErrors.categoryId || serverErrors.question || serverErrors.answer,
  );

  function change(patch: Partial<FaqDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    if (mutation.error) mutation.reset();
  }

  async function save() {
    setWasSubmitted(true);
    if (Object.keys(validateFaq(draft)).length > 0) return;
    try {
      if (faq) {
        const payload = changedFields(faq, draft);
        // Only outer spaces changed, which are not stored anyway.
        if (Object.keys(payload).length === 0) return onClose();
        await update.mutateAsync({ id: faq.id, payload });
      } else {
        await create.mutateAsync({
          ...draft,
          question: normalizeText(draft.question),
          answer: normalizeText(draft.answer),
        });
      }
      notify({
        type: "success",
        message: faq
          ? "บันทึกคำถามแล้ว"
          : draft.isPublished
            ? "เพิ่มและเผยแพร่คำถามแล้ว"
            : "เพิ่มคำถามแล้ว (ยังซ่อนจากน้องค่าย)",
      });
      onClose();
    } catch (error) {
      notify({ type: "error", message: adminErrorMessage(error) });
    }
  }

  return (
    <AdminFaqDialog
      title={faq ? "แก้ไขคำถาม" : "เพิ่มคำถาม"}
      isWide
      onClose={onClose}
      onSubmit={save}
      isSubmitDisabled={!isDirty}
      isBusy={mutation.isPending}
      isDirty={isDirty}
      error={
        mutation.error && !hasFieldError
          ? adminErrorMessage(mutation.error)
          : undefined
      }
    >
      <div className="grid gap-5 @2xl:grid-cols-2">
        <fieldset
          disabled={mutation.isPending}
          className="flex min-w-0 flex-col gap-4"
        >
          <AdminFaqCategorySelect
            categories={categories}
            value={draft.categoryId}
            error={errors.categoryId}
            onChange={(categoryId) => change({ categoryId })}
          />
          <TextField
            label="คำถาม"
            value={draft.question}
            autoComplete="off"
            error={errors.question}
            hint={`${normalizeText(draft.question).length}/${FAQ_RULES.questionMax} ตัวอักษร`}
            onChange={(event) => change({ question: event.target.value })}
          />
          <div className="flex flex-col gap-2">
            <label htmlFor={answerId} className="text-th-h3">
              คำตอบ
            </label>
            <textarea
              id={answerId}
              rows={9}
              value={draft.answer}
              aria-invalid={errors.answer ? true : undefined}
              aria-describedby={`${answerId}-hint`}
              onChange={(event) => change({ answer: event.target.value })}
              className={cn(FIELD_STYLE, "resize-y py-3")}
            />
            <div id={`${answerId}-hint`} className="text-button">
              <p
                className={
                  errors.answer ? "text-status-error" : "text-background-900/60"
                }
              >
                {errors.answer ??
                  `${normalizeText(draft.answer).length}/${FAQ_RULES.answerMax} ตัวอักษร`}
              </p>
              <p className="text-caption text-background-900/60 mt-1">
                ใช้ **ตัวหนา** ขึ้นต้นบรรทัดด้วย - เพื่อทำรายการ
                และวางลิงก์ที่ขึ้นต้นด้วย https:// ได้
              </p>
            </div>
          </div>
          <label className="text-body flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={draft.isPublished}
              onChange={(event) =>
                change({ isPublished: event.target.checked })
              }
              className="accent-neon-navy size-5 shrink-0"
            />
            เผยแพร่ให้น้องค่ายเห็น
          </label>
        </fieldset>

        <AdminFaqPreview draft={draft} />
      </div>
    </AdminFaqDialog>
  );
}

/** The camper page's own FAQ row, on the same dark colors. */
function AdminFaqPreview({ draft }: { draft: FaqDraft }) {
  const [isOpen, setOpen] = useState(true);
  const question = normalizeText(draft.question);
  const answer = normalizeText(draft.answer);

  return (
    <section
      aria-label="ตัวอย่างที่น้องค่ายเห็น"
      className="flex min-w-0 flex-col gap-2"
    >
      <h3 className="text-th-h3">ตัวอย่างที่น้องค่ายเห็น</h3>
      <div className="from-background-500 to-background-800 min-h-40 rounded-2xl bg-gradient-to-b px-5 py-3 @2xl:flex-1">
        {question || answer ? (
          <FaqItem
            item={{
              id: "preview",
              question: question || "(ยังไม่มีคำถาม)",
              answer,
              sortOrder: 0,
              updatedAt: "",
            }}
            isOpen={isOpen}
            onToggle={() => setOpen((current) => !current)}
          />
        ) : (
          <p className="text-body text-plain-cream/80 py-4">
            พิมพ์คำถามและคำตอบเพื่อดูตัวอย่าง
          </p>
        )}
      </div>
    </section>
  );
}
