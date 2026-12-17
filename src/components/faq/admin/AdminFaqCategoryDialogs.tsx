"use client";

import { useState } from "react";
import { TextField } from "@/components/ui/TextField";
import { FAQ_RULES } from "@/config/faq-rules";
import {
  useAdminCreateFaqCategory,
  useAdminDeleteFaqCategory,
  useAdminFaqs,
  useAdminUpdateFaqCategory,
} from "@/hooks/useAdminFaq";
import {
  FAQ_ERROR_MESSAGES,
  FaqApiError,
  type AdminFaqCategory,
} from "@/types/faq";
import { AdminFaqDialog } from "./AdminFaqDialog";
import {
  adminErrorMessage,
  normalizeText,
  serverFieldErrors,
  validateCategoryName,
  type AdminFaqNotify,
} from "./admin-faq-form";

export type AdminFaqCategoryFormDialogProps = {
  /** The category to rename; omit to add a new one. */
  category?: AdminFaqCategory;
  onClose: () => void;
  notify: AdminFaqNotify;
};

export function AdminFaqCategoryFormDialog({
  category,
  onClose,
  notify,
}: AdminFaqCategoryFormDialogProps) {
  const [name, setName] = useState(category?.name ?? "");
  const [wasSubmitted, setWasSubmitted] = useState(false);
  const create = useAdminCreateFaqCategory();
  const update = useAdminUpdateFaqCategory();
  const mutation = category ? update : create;

  const isDirty = name !== (category?.name ?? "");
  const serverError = serverFieldErrors(mutation.error).name;
  const fieldError =
    (wasSubmitted ? validateCategoryName(name) : undefined) ?? serverError;

  async function save() {
    setWasSubmitted(true);
    if (validateCategoryName(name)) return;
    const payload = { name: normalizeText(name) };
    try {
      if (category) await update.mutateAsync({ id: category.id, payload });
      else await create.mutateAsync(payload);
      notify({
        type: "success",
        message: category ? "แก้ไขหมวดหมู่แล้ว" : "เพิ่มหมวดหมู่แล้ว",
      });
      onClose();
    } catch (error) {
      notify({ type: "error", message: adminErrorMessage(error) });
    }
  }

  return (
    <AdminFaqDialog
      title={category ? "แก้ไขหมวดหมู่" : "เพิ่มหมวดหมู่"}
      onClose={onClose}
      onSubmit={save}
      isSubmitDisabled={!isDirty}
      isBusy={mutation.isPending}
      isDirty={isDirty}
      error={
        mutation.error && !serverError
          ? adminErrorMessage(mutation.error)
          : undefined
      }
    >
      <TextField
        label="ชื่อหมวดหมู่"
        value={name}
        autoComplete="off"
        disabled={mutation.isPending}
        error={fieldError}
        hint={`${normalizeText(name).length}/${FAQ_RULES.categoryNameMax} ตัวอักษร`}
        onChange={(event) => {
          setName(event.target.value);
          if (mutation.error) mutation.reset();
        }}
      />
    </AdminFaqDialog>
  );
}

export type AdminFaqCategoryDeleteDialogProps = {
  category: AdminFaqCategory;
  onClose: () => void;
  /** Shows the FAQs that keep the category from being deleted. */
  onShowFaqs: () => void;
  notify: AdminFaqNotify;
};

export function AdminFaqCategoryDeleteDialog({
  category,
  onClose,
  onShowFaqs,
  notify,
}: AdminFaqCategoryDeleteDialogProps) {
  // Look first, so the reason shows before the admin tries. The API still has
  // the last word, because another admin may add a FAQ in the meantime.
  const faqs = useAdminFaqs({ category: category.id, limit: 1 });
  const remove = useAdminDeleteFaqCategory();
  const isBlocked =
    (faqs.data?.items.length ?? 0) > 0 ||
    (remove.error instanceof FaqApiError &&
      remove.error.code === "CATEGORY_NOT_EMPTY");

  async function confirm() {
    try {
      await remove.mutateAsync(category.id);
      notify({ type: "success", message: "ลบหมวดหมู่แล้ว" });
      onClose();
    } catch (error) {
      notify({ type: "error", message: adminErrorMessage(error) });
    }
  }

  if (isBlocked) {
    return (
      <AdminFaqDialog
        title="ยังลบหมวดหมู่นี้ไม่ได้"
        onClose={onClose}
        onSubmit={onShowFaqs}
        submitLabel="ดูคำถามในหมวดนี้"
      >
        <p className="text-button text-neon-navy wrap-anywhere">
          หมวดหมู่ “{category.name}”
        </p>
        <p role="alert" className="text-body">
          {FAQ_ERROR_MESSAGES.CATEGORY_NOT_EMPTY}
        </p>
        <p className="text-body-sm text-background-900/70">
          คำถามที่ซ่อนอยู่นับรวมด้วย
        </p>
      </AdminFaqDialog>
    );
  }

  return (
    <AdminFaqDialog
      title="ลบหมวดหมู่นี้ใช่ไหม"
      tone="danger"
      onClose={onClose}
      onSubmit={confirm}
      submitLabel="ลบหมวดหมู่"
      isSubmitDisabled={faqs.isLoading}
      isBusy={remove.isPending}
      error={remove.error ? adminErrorMessage(remove.error) : undefined}
    >
      <p className="text-button text-neon-navy wrap-anywhere">
        หมวดหมู่ “{category.name}”
      </p>
      <p className="text-body">เมื่อลบแล้วจะกู้คืนหมวดหมู่นี้ไม่ได้</p>
    </AdminFaqDialog>
  );
}
