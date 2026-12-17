"use client";

import { ArrowUpDown, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { AdminFaqCategory } from "@/types/faq";
import { ROW_ICON_STYLE, SECONDARY_BUTTON_STYLE } from "./admin-faq-styles";

export type AdminFaqCategoryListProps = {
  /** Categories that are not deleted, in camper order. */
  categories: ReadonlyArray<AdminFaqCategory>;
  /** null: every category. */
  selectedId: string | null;
  onSelect: (categoryId: string | null) => void;
  onAdd: () => void;
  onReorder: () => void;
  onEdit: (category: AdminFaqCategory) => void;
  onDelete: (category: AdminFaqCategory) => void;
};

export function AdminFaqCategoryList({
  categories,
  selectedId,
  onSelect,
  onAdd,
  onReorder,
  onEdit,
  onDelete,
}: AdminFaqCategoryListProps) {
  const selectStyle = (isSelected: boolean) =>
    cn(
      "text-button focus-visible:outline-neon-cyan min-h-10 min-w-0 flex-1 cursor-pointer rounded-lg px-3 py-2 text-left wrap-anywhere transition focus-visible:outline-2",
      isSelected ? "bg-neon-navy text-plain-cream" : "hover:bg-plain-sky/40",
    );

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="text-th-h3">หมวดหมู่</h3>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" leftIcon={<Plus aria-hidden />} onClick={onAdd}>
          เพิ่มหมวดหมู่
        </Button>
        <Button
          size="sm"
          leftIcon={<ArrowUpDown aria-hidden />}
          disabled={categories.length < 2}
          aria-label="จัดลำดับหมวดหมู่"
          onClick={onReorder}
          className={SECONDARY_BUTTON_STYLE}
        >
          จัดลำดับ
        </Button>
      </div>
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto p-0.5 @3xl:max-h-none">
        <li className="flex">
          <button
            type="button"
            aria-pressed={selectedId === null}
            onClick={() => onSelect(null)}
            className={selectStyle(selectedId === null)}
          >
            ทุกหมวดหมู่
          </button>
        </li>
        {categories.map((category) => (
          <li key={category.id} className="flex items-center">
            <button
              type="button"
              aria-pressed={selectedId === category.id}
              onClick={() => onSelect(category.id)}
              className={selectStyle(selectedId === category.id)}
            >
              {category.name}
            </button>
            <button
              type="button"
              aria-label={`แก้ไขหมวดหมู่ ${category.name}`}
              onClick={() => onEdit(category)}
              className={ROW_ICON_STYLE}
            >
              <Pencil aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`ลบหมวดหมู่ ${category.name}`}
              onClick={() => onDelete(category)}
              className={ROW_ICON_STYLE}
            >
              <Trash2 aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
