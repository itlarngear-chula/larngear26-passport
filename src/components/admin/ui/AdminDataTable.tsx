"use client";

import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { AdminButton } from "./AdminButton";
import { getVisiblePageNumbers } from "./admin-ui-helpers";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";

export type AdminSortDirection = "asc" | "desc";

export interface AdminTableSortState {
  key: string;
  direction: AdminSortDirection;
}

export interface AdminTableColumn<T> {
  key: string;
  header: ReactNode;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  className?: string;
  headerClassName?: string;
  render: (row: T) => ReactNode;
}

export interface AdminTablePagePagination {
  mode: "pages";
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export interface AdminTableCursorPagination {
  mode: "cursor";
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  summaryText?: string;
}

export interface AdminTableLoadMorePagination {
  mode: "load_more";
  hasMore: boolean;
  isLoadingMore?: boolean;
  onLoadMore: () => void;
  summaryText?: string;
}

export type AdminTablePagination =
  | AdminTablePagePagination
  | AdminTableCursorPagination
  | AdminTableLoadMorePagination;

export interface AdminDataTableProps<T> {
  columns: ReadonlyArray<AdminTableColumn<T>>;
  rows: ReadonlyArray<T>;
  rowKey: (row: T) => string;
  sort?: AdminTableSortState;
  onSortChange?: (next: AdminTableSortState) => void;
  filterBar?: ReactNode;
  rowActions?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string;
  isLoading?: boolean;
  skeletonRowCount?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  errorTitle?: string;
  errorDescription?: string;
  onRetry?: () => void;
  pagination?: AdminTablePagination;
  caption?: string;
  /**
   * Optional compact card for narrow screens. When set, the table is hidden
   * below `md` and each row renders as a stacked card instead, so phones do
   * not get a sideways-scrolling table.
   */
  renderMobileRow?: (row: T) => ReactNode;
}

function alignClass(align: "left" | "center" | "right" | undefined): string {
  if (align === "right") return "text-right";
  if (align === "center") return "text-center";
  return "text-left";
}

export function AdminDataTable<T>({
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  filterBar,
  rowActions,
  onRowClick,
  rowClassName,
  isLoading = false,
  skeletonRowCount = 5,
  emptyTitle = "ไม่พบข้อมูล",
  emptyDescription = "ลองปรับคำค้นหาหรือตัวกรองใหม่อีกครั้ง",
  emptyActionLabel,
  onEmptyAction,
  errorTitle,
  renderMobileRow,
  errorDescription,
  onRetry,
  pagination,
  caption,
}: AdminDataTableProps<T>) {
  const handleToggleSort = (colKey: string) => {
    if (!onSortChange) return;
    if (sort?.key === colKey) {
      onSortChange({
        key: colKey,
        direction: sort.direction === "asc" ? "desc" : "asc",
      });
    } else {
      onSortChange({ key: colKey, direction: "asc" });
    }
  };

  const hasError = Boolean(errorTitle || errorDescription);
  const totalCols = columns.length + (rowActions ? 1 : 0);

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)]">
      {filterBar ? (
        <div className="border-b border-[var(--admin-border-subtle)] px-4 py-3.5 sm:px-5">
          {filterBar}
        </div>
      ) : null}

      {hasError ? (
        <div className="p-4">
          <ErrorState
            title={errorTitle}
            description={errorDescription}
            onRetry={onRetry}
            className="border-0 py-10"
          />
        </div>
      ) : isLoading ? (
        <div
          role="status"
          aria-label="กำลังโหลดข้อมูลตาราง"
          className="divide-y divide-[var(--admin-border-subtle)] px-5 py-3"
        >
          {Array.from({ length: skeletonRowCount }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-4 py-3.5">
              <div className="h-4 w-24 animate-pulse rounded-md bg-[var(--admin-skeleton)]" />
              <div className="h-4 flex-1 animate-pulse rounded-md bg-[var(--admin-skeleton)]" />
              <div className="hidden h-4 w-24 animate-pulse rounded-md bg-[var(--admin-skeleton)] sm:block" />
              <div className="h-4 w-16 animate-pulse rounded-md bg-[var(--admin-skeleton)]" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            actionLabel={emptyActionLabel}
            onAction={onEmptyAction}
            className="border-0 py-10"
          />
        </div>
      ) : (
        <>
          {renderMobileRow ? (
            <ul className="divide-y divide-[var(--admin-border-subtle)] md:hidden">
              {rows.map((row) => {
                const key = rowKey(row);
                return (
                  <li
                    key={key}
                    className={`flex items-start gap-3 px-4 py-3.5 ${rowClassName ? rowClassName(row) : ""}`}
                  >
                    {onRowClick ? (
                      <button
                        type="button"
                        onClick={() => onRowClick(row)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[var(--admin-primary)]"
                      >
                        {renderMobileRow(row)}
                      </button>
                    ) : (
                      <div className="min-w-0 flex-1">
                        {renderMobileRow(row)}
                      </div>
                    )}
                    {rowActions ? (
                      <div className="shrink-0">{rowActions(row)}</div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
          <div
            className={`overflow-x-auto ${renderMobileRow ? "hidden md:block" : ""}`}
          >
            <table className="w-full min-w-[640px] border-collapse text-sm">
              {caption ? (
                <caption className="sr-only">{caption}</caption>
              ) : null}
              <thead>
                <tr className="border-b border-[var(--admin-border-subtle)] bg-[var(--admin-surface-subtle)] text-xs font-semibold text-[var(--admin-ink-muted)]">
                  {columns.map((col) => {
                    const isSorted = sort?.key === col.key;
                    const ariaSort = col.sortable
                      ? isSorted
                        ? sort?.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                      : undefined;

                    return (
                      <th
                        key={col.key}
                        scope="col"
                        aria-sort={ariaSort}
                        className={`px-4 py-3 ${alignClass(col.align)} ${col.headerClassName ?? ""}`}
                      >
                        {col.sortable && onSortChange ? (
                          <button
                            type="button"
                            onClick={() => handleToggleSort(col.key)}
                            className="inline-flex items-center gap-1 rounded-md font-semibold text-[var(--admin-ink-muted)] transition hover:text-[var(--admin-ink)] focus-visible:outline-2 focus-visible:outline-[var(--admin-primary)]"
                          >
                            <span>{col.header}</span>
                            {isSorted ? (
                              sort?.direction === "asc" ? (
                                <ArrowUp
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ArrowDown
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )
                            ) : (
                              <ArrowUpDown
                                className="h-3.5 w-3.5 opacity-45"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </th>
                    );
                  })}
                  {rowActions ? (
                    <th scope="col" className="w-12 px-4 py-3 text-right">
                      <span className="sr-only">การจัดการ</span>
                    </th>
                  ) : null}
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--admin-border-subtle)]">
                {rows.map((row) => {
                  const key = rowKey(row);
                  const clickable = Boolean(onRowClick);
                  return (
                    <tr
                      key={key}
                      tabIndex={clickable ? 0 : undefined}
                      onClick={clickable ? () => onRowClick?.(row) : undefined}
                      onKeyDown={
                        clickable
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onRowClick?.(row);
                              }
                            }
                          : undefined
                      }
                      className={`transition ${
                        clickable
                          ? "cursor-pointer hover:bg-[var(--admin-surface-subtle)] focus-visible:bg-[var(--admin-surface-active)] focus-visible:outline-none"
                          : "hover:bg-[var(--admin-surface-subtle)]"
                      } ${rowClassName ? rowClassName(row) : ""}`}
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-3.5 text-[var(--admin-ink)] ${alignClass(col.align)} ${col.className ?? ""}`}
                        >
                          {col.render(row)}
                        </td>
                      ))}
                      {rowActions ? (
                        <td
                          className="px-4 py-3.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {rowActions(row)}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
                {rows.length === 0 && totalCols > 0 ? null : null}
              </tbody>
            </table>
          </div>

          {pagination ? (
            <div className="flex flex-col items-center justify-between gap-3 border-t border-[var(--admin-border-subtle)] px-4 py-3 text-xs text-[var(--admin-ink-muted)] sm:flex-row sm:px-5">
              {pagination.mode === "pages" ? (
                <>
                  <span>
                    แสดง{" "}
                    {Math.min(
                      (pagination.page - 1) * pagination.pageSize + 1,
                      pagination.totalItems,
                    ).toLocaleString()}
                    –
                    {Math.min(
                      pagination.page * pagination.pageSize,
                      pagination.totalItems,
                    ).toLocaleString()}{" "}
                    จาก {pagination.totalItems.toLocaleString()} รายการ
                  </span>

                  <nav
                    aria-label="แบ่งหน้าตาราง"
                    className="flex items-center gap-1"
                  >
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() =>
                        pagination.onPageChange(pagination.page - 1)
                      }
                      aria-label="หน้าก่อนหน้า"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--admin-ink-secondary)] transition hover:bg-[var(--admin-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>

                    {getVisiblePageNumbers(
                      pagination.page,
                      pagination.totalPages,
                    ).map((item, idx) =>
                      item === "ellipsis" ? (
                        <span
                          key={`ellipsis-${idx}`}
                          className="px-1.5 text-[var(--admin-ink-faint)]"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          aria-current={
                            item === pagination.page ? "page" : undefined
                          }
                          onClick={() => pagination.onPageChange(item)}
                          className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold transition ${
                            item === pagination.page
                              ? "bg-[var(--admin-ink)] text-[var(--admin-primary-ink)]"
                              : "text-[var(--admin-ink-secondary)] hover:bg-[var(--admin-surface-hover)]"
                          }`}
                        >
                          {item}
                        </button>
                      ),
                    )}

                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() =>
                        pagination.onPageChange(pagination.page + 1)
                      }
                      aria-label="หน้าถัดไป"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[var(--admin-ink-secondary)] transition hover:bg-[var(--admin-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </nav>
                </>
              ) : pagination.mode === "cursor" ? (
                <>
                  <span>
                    {pagination.summaryText ?? `แสดง ${rows.length} รายการ`}
                  </span>
                  <div className="flex items-center gap-2">
                    <AdminButton
                      variant="secondary"
                      size="sm"
                      disabled={!pagination.hasPrev}
                      onClick={pagination.onPrev}
                    >
                      ก่อนหน้า
                    </AdminButton>
                    <AdminButton
                      variant="secondary"
                      size="sm"
                      disabled={!pagination.hasNext}
                      onClick={pagination.onNext}
                    >
                      ถัดไป
                    </AdminButton>
                  </div>
                </>
              ) : (
                <>
                  <span>
                    {pagination.summaryText ?? `แสดง ${rows.length} รายการ`}
                  </span>
                  {pagination.hasMore ? (
                    <AdminButton
                      variant="secondary"
                      size="sm"
                      disabled={pagination.isLoadingMore}
                      onClick={pagination.onLoadMore}
                    >
                      {pagination.isLoadingMore
                        ? "กำลังโหลดเพิ่ม…"
                        : "โหลดเพิ่ม"}
                    </AdminButton>
                  ) : null}
                </>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
