"use client";

import { useState } from "react";
import { useAdminDeleteFaq, useAdminRestoreFaq } from "@/hooks/useAdminFaq";
import type { AdminFaqCategory, AdminFaqItem } from "@/types/faq";
import { AdminFaqCategorySelect } from "./AdminFaqCategorySelect";
import { AdminFaqDialog } from "./AdminFaqDialog";
import {
  adminErrorMessage,
  serverFieldErrors,
  type AdminFaqNotify,
} from "./admin-faq-form";

export type AdminFaqDeleteDialogProps = {
  faq: AdminFaqItem;
  onClose: () => void;
  notify: AdminFaqNotify;
};

export function AdminFaqDeleteDialog({
  faq,
  onClose,
  notify,
}: AdminFaqDeleteDialogProps) {
  const remove = useAdminDeleteFaq();

  async function confirm() {
    try {
      await remove.mutateAsync(faq.id);
      notify({ type: "success", message: "ลบคำถามแล้ว" });
      onClose();
    } catch (error) {
      notify({ type: "error", message: adminErrorMessage(error) });
    }
  }

  return (
    <AdminFaqDialog
      title="ลบคำถามนี้ใช่ไหม"
      tone="danger"
      onClose={onClose}
      onSubmit={confirm}
      submitLabel="ลบคำถาม"
      isBusy={remove.isPending}
      error={remove.error ? adminErrorMessage(remove.error) : undefined}
    >
      <p className="text-button text-neon-navy wrap-anywhere">
        “{faq.question}”
      </p>
      <p className="text-body">
        น้องค่ายจะไม่เห็นคำถามนี้อีก กู้คืนได้ภายหลังโดยเปิด
        “แสดงคำถามที่ลบแล้ว”
      </p>
    </AdminFaqDialog>
  );
}

export type AdminFaqRestoreDialogProps = {
  faq: AdminFaqItem;
  /** Categories that are not deleted. */
  categories: ReadonlyArray<AdminFaqCategory>;
  onClose: () => void;
  notify: AdminFaqNotify;
};

export function AdminFaqRestoreDialog({
  faq,
  categories,
  onClose,
  notify,
}: AdminFaqRestoreDialogProps) {
  const isCategoryDeleted = !categories.some(
    (category) => category.id === faq.categoryId,
  );
  const [categoryId, setCategoryId] = useState(
    isCategoryDeleted ? "" : faq.categoryId,
  );
  const restore = useAdminRestoreFaq();
  const categoryError = serverFieldErrors(restore.error).categoryId;

  async function confirm() {
    try {
      await restore.mutateAsync({ id: faq.id, payload: { categoryId } });
      notify({
        type: "success",
        message: faq.isPublished
          ? "กู้คืนคำถามแล้ว น้องค่ายเห็นคำถามนี้อีกครั้ง"
          : "กู้คืนคำถามแล้ว (ยังซ่อนจากน้องค่าย)",
      });
      onClose();
    } catch (error) {
      notify({ type: "error", message: adminErrorMessage(error) });
    }
  }

  return (
    <AdminFaqDialog
      title="กู้คืนคำถาม"
      onClose={onClose}
      onSubmit={confirm}
      submitLabel="กู้คืน"
      isSubmitDisabled={!categoryId}
      isBusy={restore.isPending}
      error={
        restore.error && !categoryError
          ? adminErrorMessage(restore.error)
          : undefined
      }
    >
      <p className="text-button text-neon-navy wrap-anywhere">
        “{faq.question}”
      </p>
      <p className="text-body">
        {isCategoryDeleted
          ? "หมวดหมู่เดิมถูกลบไปแล้ว กรุณาเลือกหมวดหมู่ใหม่"
          : "คำถามจะไปอยู่ท้ายหมวดหมู่ที่เลือก"}
      </p>
      <AdminFaqCategorySelect
        categories={categories}
        value={categoryId}
        error={categoryError}
        disabled={restore.isPending}
        onChange={(id) => {
          setCategoryId(id);
          if (restore.error) restore.reset();
        }}
      />
    </AdminFaqDialog>
  );
}
