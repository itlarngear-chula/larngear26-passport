"use client";

import { ArrowUpDown, Plus } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { FAQ_RULES } from "@/config/faq-rules";
import { useAdminFaqCategories } from "@/hooks/useAdminFaq";
import { cn } from "@/lib/cn";
import type {
  AdminFaqCategory,
  AdminFaqItem,
  AdminFaqStatusFilter,
} from "@/types/faq";
import {
  AdminFaqCategoryDeleteDialog,
  AdminFaqCategoryFormDialog,
} from "./AdminFaqCategoryDialogs";
import { AdminFaqCategoryList } from "./AdminFaqCategoryList";
import { AdminFaqFormDialog } from "./AdminFaqFormDialog";
import {
  AdminFaqDeleteDialog,
  AdminFaqRestoreDialog,
} from "./AdminFaqItemDialogs";
import { AdminFaqList } from "./AdminFaqList";
import { AdminFaqReorderDialog } from "./AdminFaqReorderDialog";
import {
  adminErrorMessage,
  type AdminFaqNotice,
  type AdminFaqNotify,
} from "./admin-faq-form";
import { FIELD_STYLE, SECONDARY_BUTTON_STYLE } from "./admin-faq-styles";

const SEARCH_DELAY_MS = 300;

type OpenDialog =
  | { type: "categoryForm"; category?: AdminFaqCategory }
  | { type: "categoryDelete"; category: AdminFaqCategory }
  | { type: "reorder"; category?: AdminFaqCategory }
  | { type: "faqForm"; faq?: AdminFaqItem }
  | { type: "faqDelete"; faq: AdminFaqItem }
  | { type: "faqRestore"; faq: AdminFaqItem };

export type AdminFaqPanelProps = {
  /**
   * Called after every change that worked or failed, e.g. to show a toast.
   * Without it, the panel shows the last message itself.
   */
  onNotify?: AdminFaqNotify;
  className?: string;
};

/**
 * FAQ management for admins (IT-06-FE-04). It has no route, layout or role
 * check of its own: mount it on a page that only admins can open. The API
 * checks the role again on every request.
 */
export function AdminFaqPanel({ onNotify, className }: AdminFaqPanelProps) {
  const headingId = useId();
  const statusId = useId();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<AdminFaqStatusFilter | "">("");
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [search, setSearch] = useState("");
  const [keyword, setKeyword] = useState("");
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [notice, setNotice] = useState<AdminFaqNotice | null>(null);
  const notify = onNotify ?? setNotice;
  const closeDialog = () => setDialog(null);

  useEffect(() => {
    const timer = setTimeout(() => setKeyword(search.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // Deleted categories are needed for the names on deleted FAQs.
  const categoryQuery = useAdminFaqCategories(true);
  const allCategories = categoryQuery.data;
  const categories = useMemo(
    () => (allCategories ?? []).filter((item) => item.deletedAt === null),
    [allCategories],
  );
  const categoryNames = useMemo(
    () => new Map((allCategories ?? []).map((item) => [item.id, item.name])),
    [allCategories],
  );
  // undefined again once the selected category is deleted.
  const selected = categories.find((item) => item.id === selectedId);

  const query = {
    category: selected?.id,
    status: status || undefined,
    keyword: keyword || undefined,
    includeDeleted,
  };

  function showAllOf(category: AdminFaqCategory) {
    setSelectedId(category.id);
    setStatus("");
    setSearch("");
    setKeyword("");
    closeDialog();
  }

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "bg-base-white text-background-900 @container w-full rounded-3xl p-4 sm:p-6",
        className,
      )}
    >
      <h2 id={headingId} className="text-th-h1">
        จัดการคำถามที่พบบ่อย
      </h2>
      <p
        role="status"
        className={cn(
          "text-button",
          notice && "mt-3 rounded-lg px-4 py-3",
          notice?.type === "success" ? "bg-plain-mint" : "bg-plain-pink-light",
        )}
      >
        {notice?.message}
      </p>

      {categoryQuery.error && !allCategories ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 py-10 text-center"
        >
          <p className="text-body">{adminErrorMessage(categoryQuery.error)}</p>
          <Button size="sm" onClick={() => void categoryQuery.refetch()}>
            ลองอีกครั้ง
          </Button>
        </div>
      ) : !allCategories ? (
        <p role="status" className="text-body py-10 text-center">
          กำลังโหลด…
        </p>
      ) : (
        <div className="mt-5 grid gap-6 @3xl:grid-cols-[17rem_minmax(0,1fr)]">
          <AdminFaqCategoryList
            categories={categories}
            selectedId={selected?.id ?? null}
            onSelect={setSelectedId}
            onAdd={() => setDialog({ type: "categoryForm" })}
            onReorder={() => setDialog({ type: "reorder" })}
            onEdit={(category) => setDialog({ type: "categoryForm", category })}
            onDelete={(category) =>
              setDialog({ type: "categoryDelete", category })
            }
          />

          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-th-h3 min-w-0 wrap-anywhere">
                {selected?.name ?? "คำถามทั้งหมด"}
              </h3>
              <div className="flex flex-wrap gap-2">
                {selected && (
                  <Button
                    size="sm"
                    leftIcon={<ArrowUpDown aria-hidden />}
                    aria-label="จัดลำดับคำถาม"
                    onClick={() =>
                      setDialog({ type: "reorder", category: selected })
                    }
                    className={SECONDARY_BUTTON_STYLE}
                  >
                    จัดลำดับ
                  </Button>
                )}
                <Button
                  size="sm"
                  leftIcon={<Plus aria-hidden />}
                  disabled={categories.length === 0}
                  onClick={() => setDialog({ type: "faqForm" })}
                >
                  เพิ่มคำถาม
                </Button>
              </div>
            </div>
            <p className="text-caption text-background-900/70">
              {categories.length === 0
                ? "เพิ่มหมวดหมู่ก่อน แล้วจึงเพิ่มคำถามได้"
                : !selected && "เลือกหมวดหมู่เพื่อจัดลำดับคำถามในหมวดนั้น"}
            </p>

            <div className="grid gap-3 @lg:grid-cols-[minmax(0,1fr)_11rem]">
              <TextField
                label="ค้นหา"
                placeholder="คำในคำถามหรือคำตอบ"
                value={search}
                maxLength={FAQ_RULES.searchQueryMax}
                autoComplete="off"
                onChange={(event) => setSearch(event.target.value)}
                onClear={() => setSearch("")}
              />
              <div className="flex flex-col gap-2">
                <label htmlFor={statusId} className="text-th-h3">
                  สถานะ
                </label>
                <select
                  id={statusId}
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as AdminFaqStatusFilter | "")
                  }
                  className={cn(FIELD_STYLE, "h-12")}
                >
                  <option value="">ทั้งหมด</option>
                  <option value="published">เผยแพร่อยู่</option>
                  <option value="hidden">ซ่อนอยู่</option>
                </select>
              </div>
            </div>
            <label className="text-body-sm flex w-fit cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={includeDeleted}
                onChange={(event) => setIncludeDeleted(event.target.checked)}
                className="accent-neon-navy size-5"
              />
              แสดงคำถามที่ลบแล้ว
            </label>

            <AdminFaqList
              key={JSON.stringify(query)}
              query={query}
              categoryNames={categoryNames}
              onEdit={(faq) => setDialog({ type: "faqForm", faq })}
              onDelete={(faq) => setDialog({ type: "faqDelete", faq })}
              onRestore={(faq) => setDialog({ type: "faqRestore", faq })}
              notify={notify}
            />
          </div>
        </div>
      )}

      {dialog?.type === "categoryForm" && (
        <AdminFaqCategoryFormDialog
          category={dialog.category}
          onClose={closeDialog}
          notify={notify}
        />
      )}
      {dialog?.type === "categoryDelete" && (
        <AdminFaqCategoryDeleteDialog
          category={dialog.category}
          onClose={closeDialog}
          onShowFaqs={() => showAllOf(dialog.category)}
          notify={notify}
        />
      )}
      {dialog?.type === "reorder" && (
        <AdminFaqReorderDialog
          category={dialog.category}
          onClose={closeDialog}
          notify={notify}
        />
      )}
      {dialog?.type === "faqForm" && (
        <AdminFaqFormDialog
          faq={dialog.faq}
          categories={categories}
          defaultCategoryId={selected?.id}
          onClose={closeDialog}
          notify={notify}
        />
      )}
      {dialog?.type === "faqDelete" && (
        <AdminFaqDeleteDialog
          faq={dialog.faq}
          onClose={closeDialog}
          notify={notify}
        />
      )}
      {dialog?.type === "faqRestore" && (
        <AdminFaqRestoreDialog
          faq={dialog.faq}
          categories={categories}
          onClose={closeDialog}
          notify={notify}
        />
      )}
    </section>
  );
}
