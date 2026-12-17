"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FAQ_RULES } from "@/config/faq-rules";
import { useAdminReorderFaq } from "@/hooks/useAdminFaq";
import { FAQ_QUERY_KEYS, shouldRetryFaqQuery } from "@/hooks/useFaq";
import { adminListCategories, adminListFaqs } from "@/lib/api/faq";
import type { AdminFaqCategory, AdminFaqItem } from "@/types/faq";
import { AdminFaqDialog } from "./AdminFaqDialog";
import {
  adminErrorMessage,
  moveItem,
  type AdminFaqNotify,
} from "./admin-faq-form";
import { ROW_ICON_STYLE, SECONDARY_BUTTON_STYLE } from "./admin-faq-styles";

type ReorderEntry = { id: string; label: string };

/** Every FAQ of a category, hidden ones included, across all pages. */
async function loadAllFaqs(categoryId: string): Promise<Array<AdminFaqItem>> {
  const items: Array<AdminFaqItem> = [];
  let cursor: string | null = null;
  do {
    const page = await adminListFaqs({
      category: categoryId,
      limit: FAQ_RULES.adminListMaxLimit,
      cursor,
    });
    items.push(...page.items);
    cursor = page.nextCursor;
  } while (cursor);
  return items;
}

export type AdminFaqReorderDialogProps = {
  /** Reorders this category's FAQs; omit to reorder the categories. */
  category?: AdminFaqCategory;
  onClose: () => void;
  notify: AdminFaqNotify;
};

/**
 * Ordering has its own dialog because the API needs every id in the set at
 * once, which the filtered and paged list cannot give. It also saves one time
 * for any number of moves.
 */
export function AdminFaqReorderDialog({
  category,
  onClose,
  notify,
}: AdminFaqReorderDialogProps) {
  const list = useQuery({
    queryKey: [...FAQ_QUERY_KEYS.adminAll, "reorder", category?.id ?? null],
    queryFn: async (): Promise<Array<ReorderEntry>> =>
      category
        ? (await loadAllFaqs(category.id)).map((faq) => ({
            id: faq.id,
            label: faq.isPublished
              ? faq.question
              : `${faq.question} (ซ่อนอยู่)`,
          }))
        : (await adminListCategories()).map((item) => ({
            id: item.id,
            label: item.name,
          })),
    retry: shouldRetryFaqQuery,
    // Read once each time the dialog opens; a refetch must not move the rows.
    staleTime: Infinity,
    gcTime: 0,
  });
  const [moved, setMoved] = useState<Array<ReorderEntry> | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const reorder = useAdminReorderFaq();

  const entries = moved ?? list.data ?? [];
  const isDirty =
    moved !== null &&
    moved.some((entry, index) => entry.id !== list.data?.[index]?.id);

  function move(index: number, step: -1 | 1) {
    setMoved(moveItem(entries, index, step));
    setAnnouncement(
      `ย้าย ${entries[index].label} ไปลำดับที่ ${index + step + 1}`,
    );
    if (reorder.error) reorder.reset();
  }

  async function save() {
    const ids = entries.map((entry) => entry.id);
    try {
      await reorder.mutateAsync(
        category
          ? { target: "faqs", categoryId: category.id, ids }
          : { target: "categories", ids },
      );
      notify({ type: "success", message: "บันทึกลำดับแล้ว" });
      onClose();
    } catch (error) {
      notify({ type: "error", message: adminErrorMessage(error) });
    }
  }

  return (
    <AdminFaqDialog
      title={
        category ? `จัดลำดับคำถามใน “${category.name}”` : "จัดลำดับหมวดหมู่"
      }
      onClose={onClose}
      onSubmit={save}
      submitLabel="บันทึกลำดับ"
      isSubmitDisabled={!isDirty}
      isBusy={reorder.isPending}
      isDirty={isDirty}
      error={reorder.error ? adminErrorMessage(reorder.error) : undefined}
    >
      {list.isLoading && <p className="text-body">กำลังโหลด…</p>}
      {Boolean(list.error) && (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-body">{adminErrorMessage(list.error)}</p>
          <Button
            size="sm"
            onClick={() => void list.refetch()}
            className={SECONDARY_BUTTON_STYLE}
          >
            ลองอีกครั้ง
          </Button>
        </div>
      )}
      <ol className="divide-plain-sky divide-y">
        {entries.map((entry, index) => (
          <li key={entry.id} className="flex items-center gap-2 py-1">
            <span className="text-button w-7 shrink-0 tabular-nums">
              {index + 1}.
            </span>
            <span className="text-body-sm min-w-0 flex-1 wrap-anywhere">
              {entry.label}
            </span>
            {/* aria-disabled, so focus stays here when a row reaches an end. */}
            <button
              type="button"
              aria-label={`เลื่อน ${entry.label} ขึ้น`}
              aria-disabled={index === 0}
              disabled={reorder.isPending}
              onClick={() => index > 0 && move(index, -1)}
              className={`${ROW_ICON_STYLE} aria-disabled:opacity-30`}
            >
              <ArrowUp aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`เลื่อน ${entry.label} ลง`}
              aria-disabled={index === entries.length - 1}
              disabled={reorder.isPending}
              onClick={() => index < entries.length - 1 && move(index, 1)}
              className={`${ROW_ICON_STYLE} aria-disabled:opacity-30`}
            >
              <ArrowDown aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </AdminFaqDialog>
  );
}
