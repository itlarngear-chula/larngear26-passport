"use client";

import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FAQ_RULES } from "@/config/faq-rules";
import { useAdminFaqs, useAdminUpdateFaq } from "@/hooks/useAdminFaq";
import { cn } from "@/lib/cn";
import type { AdminFaqItem, AdminFaqListQuery } from "@/types/faq";
import { adminErrorMessage, type AdminFaqNotify } from "./admin-faq-form";
import {
  BADGE_STYLE,
  ROW_ICON_STYLE,
  SECONDARY_BUTTON_STYLE,
} from "./admin-faq-styles";

export type AdminFaqListProps = {
  /** Give the list a new `key` when this changes, to start at page 1. */
  query: Omit<AdminFaqListQuery, "limit" | "cursor">;
  /** Category names by id, deleted categories included. */
  categoryNames: ReadonlyMap<string, string>;
  onEdit: (faq: AdminFaqItem) => void;
  onDelete: (faq: AdminFaqItem) => void;
  onRestore: (faq: AdminFaqItem) => void;
  notify: AdminFaqNotify;
};

export function AdminFaqList({
  query,
  categoryNames,
  onEdit,
  onDelete,
  onRestore,
  notify,
}: AdminFaqListProps) {
  // Cursors of the pages after the first; the last one is the page shown.
  const [cursors, setCursors] = useState<ReadonlyArray<string>>([]);
  const list = useAdminFaqs({
    ...query,
    limit: FAQ_RULES.adminListDefaultLimit,
    cursor: cursors.at(-1) ?? null,
  });
  const nextCursor = list.data?.nextCursor;

  if (list.isLoading) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">กำลังโหลดคำถาม</span>
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="bg-plain-sky/40 h-24 animate-pulse rounded-2xl motion-reduce:animate-none"
          />
        ))}
      </div>
    );
  }

  if (list.error && !list.data) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 py-10 text-center"
      >
        <p className="text-body">{adminErrorMessage(list.error)}</p>
        <Button size="sm" onClick={() => void list.refetch()}>
          ลองอีกครั้ง
        </Button>
      </div>
    );
  }

  const items = list.data?.items ?? [];
  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 ? (
        <p className="text-body text-background-900/70 py-10 text-center">
          {query.keyword || query.status
            ? "ไม่พบคำถามที่ตรงกับตัวกรอง"
            : "ยังไม่มีคำถาม"}
        </p>
      ) : (
        <ul
          aria-label="รายการคำถาม"
          aria-busy={list.isFetching}
          className="flex flex-col gap-3"
        >
          {items.map((faq) => (
            <AdminFaqRow
              key={faq.id}
              faq={faq}
              categoryName={categoryNames.get(faq.categoryId) ?? "-"}
              onEdit={onEdit}
              onDelete={onDelete}
              onRestore={onRestore}
              notify={notify}
            />
          ))}
        </ul>
      )}
      {(cursors.length > 0 || nextCursor) && (
        <nav
          aria-label="หน้ารายการคำถาม"
          className="flex items-center justify-center gap-3"
        >
          <Button
            size="sm"
            disabled={cursors.length === 0}
            onClick={() => setCursors(cursors.slice(0, -1))}
            className={SECONDARY_BUTTON_STYLE}
          >
            ก่อนหน้า
          </Button>
          <span className="text-button">หน้า {cursors.length + 1}</span>
          <Button
            size="sm"
            disabled={!nextCursor}
            onClick={() => nextCursor && setCursors([...cursors, nextCursor])}
            className={SECONDARY_BUTTON_STYLE}
          >
            ถัดไป
          </Button>
        </nav>
      )}
    </div>
  );
}

type AdminFaqRowProps = {
  faq: AdminFaqItem;
  categoryName: string;
} & Pick<AdminFaqListProps, "onEdit" | "onDelete" | "onRestore" | "notify">;

function AdminFaqRow({
  faq,
  categoryName,
  onEdit,
  onDelete,
  onRestore,
  notify,
}: AdminFaqRowProps) {
  const update = useAdminUpdateFaq();
  const isDeleted = faq.deletedAt !== null;

  async function togglePublished() {
    const isPublished = !faq.isPublished;
    try {
      // Awaited rather than given callbacks: with a status filter on, this
      // row leaves the list before the callbacks would run.
      await update.mutateAsync({ id: faq.id, payload: { isPublished } });
      notify({
        type: "success",
        message: isPublished ? "เผยแพร่คำถามแล้ว" : "ซ่อนคำถามแล้ว",
      });
    } catch (error) {
      notify({ type: "error", message: adminErrorMessage(error) });
    }
  }

  return (
    <li
      className={cn(
        "border-plain-sky flex flex-col gap-3 rounded-2xl border p-4",
        isDeleted && "bg-plain-sky/20 border-dashed",
      )}
    >
      <div className="flex flex-wrap gap-2">
        <span className={cn(BADGE_STYLE, "bg-plain-sky/50")}>
          {categoryName}
        </span>
        {isDeleted ? (
          <span className={cn(BADGE_STYLE, "bg-plain-pink")}>ลบแล้ว</span>
        ) : (
          <span
            className={cn(
              BADGE_STYLE,
              faq.isPublished ? "bg-plain-mint" : "bg-plain-peach",
            )}
          >
            {faq.isPublished ? "เผยแพร่อยู่" : "ซ่อนอยู่"}
          </span>
        )}
      </div>
      <div>
        <h4 className="text-th-h3 wrap-anywhere">{faq.question}</h4>
        <p className="text-body-sm text-background-900/70 line-clamp-2 wrap-anywhere whitespace-pre-line">
          {faq.answer}
        </p>
      </div>
      <div className="flex items-center justify-end gap-1">
        {isDeleted ? (
          <Button
            size="sm"
            leftIcon={<RotateCcw aria-hidden />}
            aria-label={`กู้คืน ${faq.question}`}
            onClick={() => onRestore(faq)}
            className={SECONDARY_BUTTON_STYLE}
          >
            กู้คืน
          </Button>
        ) : (
          <>
            <button
              type="button"
              role="switch"
              aria-checked={faq.isPublished}
              aria-label={`เผยแพร่ ${faq.question}`}
              disabled={update.isPending}
              onClick={togglePublished}
              className="text-button focus-visible:outline-neon-cyan mr-auto inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg transition focus-visible:outline-2 disabled:opacity-50"
            >
              <span
                aria-hidden
                className={cn(
                  "flex h-6 w-11 items-center rounded-full p-0.5 transition-colors",
                  faq.isPublished ? "bg-neon-navy" : "bg-base-muted",
                )}
              >
                <span
                  className={cn(
                    "bg-base-white size-5 rounded-full transition-transform motion-reduce:transition-none",
                    faq.isPublished && "translate-x-5",
                  )}
                />
              </span>
              เผยแพร่
            </button>
            <button
              type="button"
              aria-label={`แก้ไข ${faq.question}`}
              onClick={() => onEdit(faq)}
              className={ROW_ICON_STYLE}
            >
              <Pencil aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`ลบ ${faq.question}`}
              onClick={() => onDelete(faq)}
              className={ROW_ICON_STYLE}
            >
              <Trash2 aria-hidden />
            </button>
          </>
        )}
      </div>
    </li>
  );
}
