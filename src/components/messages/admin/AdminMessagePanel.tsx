"use client";

import { Megaphone, RefreshCw, ShieldAlert } from "lucide-react";
import { useCallback, useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import {
  DEFAULT_ADMIN_MESSAGE_FILTERS,
  useAdminDeleteMessage,
  useAdminMessages,
  useMessageTargets,
  type AdminMessageFilters as Filters,
} from "@/hooks/useAdminMessages";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/cn";
import type { AdminMessage } from "@/types/message";
import { AdminAnnouncementComposer } from "./AdminAnnouncementComposer";
import { AdminConfirmDialog } from "./AdminConfirmDialog";
import { AdminEditMessageDialog } from "./AdminEditMessageDialog";
import { AdminMessageCard } from "./AdminMessageCard";
import { AdminMessageDetailDialog } from "./AdminMessageDetailDialog";
import { AdminMessageFilters } from "./AdminMessageFilters";
import {
  isAccessError,
  kindLabel,
  toAdminErrorMessage,
  type AdminNotice,
} from "./admin-message-format";

export type AdminMessagePanelProps = {
  /**
   * Feedback after each admin action. Without it the panel shows a toast,
   * so it also works outside the dashboard.
   */
  onNotify?: (notice: AdminNotice) => void;
  /** Filters to start with, e.g. one house. */
  initialFilters?: Partial<Filters>;
  className?: string;
};

type OpenDialog =
  | { type: "detail"; message: AdminMessage }
  | { type: "edit"; message: AdminMessage }
  | { type: "delete"; message: AdminMessage }
  | { type: "compose" }
  | null;

function showToast({ type, message }: AdminNotice) {
  if (type === "success") toast.success(message);
  else toast.error(message);
}

/**
 * Admin moderation of the Christmas tree and house announcements: list,
 * filter, view, edit, delete, and post announcements.
 *
 * Self-contained: no routing or dashboard layout. It fills the width it is
 * given and adapts with container queries, so it fits a dashboard column as
 * well as a full page. Renders nothing usable for anyone but an admin; the
 * API checks the role again on every call.
 */
export function AdminMessagePanel({
  onNotify,
  initialFilters,
  className,
}: AdminMessagePanelProps) {
  const { user, status } = useAuth();
  const isAdmin = user?.role === "admin";
  const titleId = useId();
  const notify = useCallback(
    (notice: AdminNotice) => (onNotify ?? showToast)(notice),
    [onNotify],
  );

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "bg-base-white text-background-900 @container flex flex-col gap-4 rounded-3xl p-4 @lg:p-6",
        className,
      )}
    >
      {status === "loading" ? (
        <>
          <PanelTitle id={titleId} />
          <ListSkeleton />
        </>
      ) : isAdmin ? (
        <AdminContent
          titleId={titleId}
          notify={notify}
          initialFilters={initialFilters}
        />
      ) : (
        <>
          <PanelTitle id={titleId} />
          <AccessDenied />
        </>
      )}
    </section>
  );
}

function PanelTitle({ id }: { id: string }) {
  return (
    <h2 id={id} className="text-th-h2 text-background-900">
      จัดการข้อความต้นคริสต์มาส
    </h2>
  );
}

function AdminContent({
  titleId,
  notify,
  initialFilters,
}: {
  titleId: string;
  notify: (notice: AdminNotice) => void;
  initialFilters?: Partial<Filters>;
}) {
  const [filters, setFilters] = useState<Filters>({
    ...DEFAULT_ADMIN_MESSAGE_FILTERS,
    ...initialFilters,
  });
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const targetsQuery = useMessageTargets();
  const listQuery = useAdminMessages(filters);
  const messages = listQuery.data?.pages.flatMap((page) => page.items) ?? [];
  // Deleting every loaded row leaves none on screen until the reload brings
  // the next ones, so that is loading, not an empty list.
  const isLoading =
    listQuery.isPending ||
    (messages.length === 0 &&
      (listQuery.isFetching || (listQuery.hasNextPage && !listQuery.isError)));
  const close = () => setDialog(null);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <PanelTitle id={titleId} />
          <p className="text-body-sm text-background-900/60">
            ข้อความบนต้นคริสต์มาสและประกาศของทั้ง 8 บ้าน
          </p>
        </div>
        <IconButton
          label="โหลดใหม่"
          icon={
            <RefreshCw className={cn(listQuery.isFetching && "animate-spin")} />
          }
          disabled={listQuery.isFetching}
          onClick={() => void listQuery.refetch()}
        />
        <Button
          size="sm"
          leftIcon={<Megaphone />}
          onClick={() => setDialog({ type: "compose" })}
        >
          สร้างประกาศ
        </Button>
      </div>

      <AdminMessageFilters
        value={filters}
        onChange={setFilters}
        targets={targetsQuery.data}
      />

      {/* Loading state when there are no rows; refreshes keep the old ones. */}
      {isLoading ? (
        <ListSkeleton />
      ) : listQuery.isError && messages.length === 0 ? (
        <ListError
          error={listQuery.error}
          onRetry={() => void listQuery.refetch()}
        />
      ) : messages.length === 0 ? (
        <EmptyList filters={filters} />
      ) : (
        <>
          {/* The rows on screen may be out of date: say so. */}
          {listQuery.isRefetchError && (
            <p role="alert" className="text-button text-status-error">
              โหลดใหม่ไม่สำเร็จ: {toAdminErrorMessage(listQuery.error)}
            </p>
          )}
          <p aria-live="polite" className="text-caption text-background-900/60">
            แสดง {messages.length} รายการ
            {listQuery.hasNextPage && " (มีเพิ่มเติม)"}
          </p>
          <ul className="grid gap-3 @2xl:grid-cols-2 @6xl:grid-cols-3">
            {messages.map((message) => (
              <li key={message.id}>
                <AdminMessageCard
                  message={message}
                  targets={targetsQuery.data}
                  onView={() => setDialog({ type: "detail", message })}
                  onEdit={() => setDialog({ type: "edit", message })}
                  onDelete={() => setDialog({ type: "delete", message })}
                />
              </li>
            ))}
          </ul>
          {listQuery.isFetchNextPageError && (
            <p role="alert" className="text-button text-status-error">
              {toAdminErrorMessage(listQuery.error)}
            </p>
          )}
          {listQuery.hasNextPage && (
            <Button
              size="sm"
              disabled={listQuery.isFetchingNextPage}
              onClick={() => void listQuery.fetchNextPage()}
              className="self-center"
            >
              {listQuery.isFetchingNextPage ? "กำลังโหลด…" : "โหลดเพิ่มเติม"}
            </Button>
          )}
        </>
      )}

      {dialog?.type === "detail" && (
        <AdminMessageDetailDialog
          message={dialog.message}
          targets={targetsQuery.data}
          onClose={close}
          onEdit={() => setDialog({ type: "edit", message: dialog.message })}
          onDelete={() =>
            setDialog({ type: "delete", message: dialog.message })
          }
        />
      )}
      {dialog?.type === "edit" && (
        <AdminEditMessageDialog
          message={dialog.message}
          onClose={close}
          onNotify={notify}
        />
      )}
      {dialog?.type === "delete" && (
        <DeleteMessageDialog
          message={dialog.message}
          onClose={close}
          onNotify={notify}
        />
      )}
      {dialog?.type === "compose" && (
        <AdminAnnouncementComposer onClose={close} onNotify={notify} />
      )}
    </>
  );
}

function DeleteMessageDialog({
  message,
  onClose,
  onNotify,
}: {
  message: AdminMessage;
  onClose: () => void;
  onNotify: (notice: AdminNotice) => void;
}) {
  const { mutate, isPending } = useAdminDeleteMessage();
  const [error, setError] = useState<string | null>(null);
  const isDecoration = message.decoration !== null;

  function handleConfirm() {
    if (isPending) return;
    setError(null);
    mutate(message.id, {
      onSuccess: () => {
        onNotify({ type: "success", message: "ลบข้อความแล้ว" });
        onClose();
      },
      onError: (failure) => {
        const text = toAdminErrorMessage(failure);
        setError(text);
        onNotify({ type: "error", message: `ลบไม่สำเร็จ: ${text}` });
      },
    });
  }

  return (
    <AdminConfirmDialog
      title="ลบข้อความนี้?"
      description={
        isDecoration
          ? "ของตกแต่งนี้จะหายจากต้นคริสต์มาสของผู้เข้าค่ายเมื่อโหลดใหม่"
          : `ผู้เข้าค่ายจะไม่เห็น${kindLabel(message)}นี้อีก`
      }
      confirmLabel="ลบ"
      busyLabel="กำลังลบ…"
      tone="danger"
      isBusy={isPending}
      error={error}
      onCancel={onClose}
      onConfirm={handleConfirm}
    >
      <div className="bg-plain-sky/30 text-base-black max-h-36 overflow-y-auto rounded-lg px-4 py-3 wrap-anywhere">
        <p className="text-button font-semibold">
          {message.author.displayName}
        </p>
        <p className="text-body whitespace-pre-line">{message.content}</p>
      </div>
    </AdminConfirmDialog>
  );
}

function ListSkeleton() {
  return (
    <div
      role="status"
      aria-label="กำลังโหลดข้อความ"
      className="grid gap-3 @2xl:grid-cols-2 @6xl:grid-cols-3"
    >
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          className="border-plain-sky flex animate-pulse gap-3 rounded-2xl border p-3"
        >
          <span className="bg-plain-sky/60 size-14 shrink-0 rounded-xl" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="bg-plain-sky/60 h-4 w-1/3 rounded" />
            <span className="bg-plain-sky/40 h-3 w-1/2 rounded" />
            <span className="bg-plain-sky/40 h-3 w-full rounded" />
          </span>
        </div>
      ))}
    </div>
  );
}

function ListError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  if (isAccessError(error))
    return <AccessDenied message={toAdminErrorMessage(error)} />;
  return (
    <div
      role="alert"
      className="border-status-error/40 bg-plain-blush flex flex-col items-center gap-3 rounded-2xl border px-4 py-8 text-center"
    >
      <p className="text-th-h4 text-background-900">โหลดข้อความไม่สำเร็จ</p>
      <p className="text-body text-background-900/60">
        {toAdminErrorMessage(error)}
      </p>
      <Button size="sm" leftIcon={<RefreshCw />} onClick={onRetry}>
        ลองอีกครั้ง
      </Button>
    </div>
  );
}

function EmptyList({ filters }: { filters: Filters }) {
  const isFiltered =
    filters.target !== null || filters.kind !== null || filters.includeDeleted;
  return (
    <div className="border-plain-sky flex flex-col items-center gap-1 rounded-2xl border border-dashed px-4 py-10 text-center">
      <p className="text-th-h4 text-background-900">ยังไม่มีข้อความ</p>
      <p className="text-body text-background-900/60">
        {isFiltered
          ? "ไม่มีข้อความที่ตรงกับตัวกรองนี้"
          : "เมื่อผู้เข้าค่ายตกแต่งต้นคริสต์มาสหรือมีประกาศ จะแสดงที่นี่"}
      </p>
    </div>
  );
}

function AccessDenied({
  message = "เฉพาะผู้ดูแลระบบเท่านั้นที่จัดการข้อความได้",
}: {
  message?: string;
}) {
  return (
    <div
      role="alert"
      className="bg-plain-blush flex flex-col items-center gap-2 rounded-2xl px-4 py-10 text-center"
    >
      <ShieldAlert aria-hidden className="text-status-error size-8" />
      <p className="text-th-h4 text-background-900">ไม่มีสิทธิ์เข้าถึง</p>
      <p className="text-body text-background-900/60">{message}</p>
    </div>
  );
}
