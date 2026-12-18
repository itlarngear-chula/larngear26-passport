import { Eye, Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { AdminMessage, MessageTarget } from "@/types/message";
import { decorationName } from "../DecorationPicker";
import { AdminMessageIcon } from "./AdminMessageIcon";
import {
  formatMessageTime,
  kindLabel,
  targetLabel,
} from "./admin-message-format";
import { BADGE_STYLE } from "./admin-styles";

export type AdminMessageCardProps = {
  message: AdminMessage;
  targets: ReadonlyArray<MessageTarget> | undefined;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

/** One row of the admin list. A deleted message can only be viewed. */
export function AdminMessageCard({
  message,
  targets,
  onView,
  onEdit,
  onDelete,
}: AdminMessageCardProps) {
  const isDeleted = message.deletedAt !== null;
  const name = message.author.displayName;

  return (
    <article
      aria-label={`${name}: ${message.content}`}
      className={cn(
        "border-plain-sky bg-base-white flex gap-3 rounded-2xl border p-3",
        isDeleted && "border-status-error/40 bg-plain-blush",
      )}
    >
      <AdminMessageIcon
        message={message}
        className={cn(isDeleted && "opacity-50 grayscale")}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-button-lg text-background-900 truncate">{name}</p>
          <KindBadge message={message} />
          {isDeleted && (
            <span
              className={cn(BADGE_STYLE, "bg-status-error text-base-white")}
            >
              ลบแล้ว
            </span>
          )}
        </div>
        <p className="text-caption text-background-900/60">
          {targetLabel(message, targets)} ·{" "}
          <time dateTime={message.createdAt}>
            {formatMessageTime(message.createdAt)}
          </time>
          {message.editedAt && " · แก้ไขแล้ว"}
        </p>
        <p
          className={cn(
            "text-body text-base-black line-clamp-3 wrap-anywhere whitespace-pre-line",
            isDeleted && "text-base-black/60 line-through",
          )}
        >
          {message.content}
        </p>

        <div className="-mb-1 flex flex-wrap justify-end gap-1">
          <CardAction label="ดูรายละเอียด" onClick={onView}>
            <Eye />
          </CardAction>
          {!isDeleted && (
            <>
              <CardAction label="แก้ไข" onClick={onEdit}>
                <Pencil />
              </CardAction>
              <CardAction label="ลบ" onClick={onDelete} isDanger>
                <Trash2 />
              </CardAction>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function KindBadge({ message }: { message: AdminMessage }) {
  if (message.decoration === null)
    return (
      <span className={cn(BADGE_STYLE, "bg-plain-lavender text-neon-navy")}>
        {kindLabel(message)}
      </span>
    );
  return (
    <span className={cn(BADGE_STYLE, "bg-plain-mint text-neon-navy")}>
      {decorationName(message.decoration)}
    </span>
  );
}

type CardActionProps = {
  label: string;
  onClick: () => void;
  isDanger?: boolean;
  children: ReactNode;
};

/** Icon and text: admins act on many rows, so the words help. */
function CardAction({ label, onClick, isDanger, children }: CardActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "text-caption text-neon-navy hover:bg-plain-sky/40 focus-visible:outline-neon-cyan inline-flex h-9 items-center gap-1 rounded-lg px-2 font-semibold focus-visible:outline-2 [&_svg]:size-4",
        isDanger && "text-status-error hover:bg-status-error/10",
      )}
    >
      {children}
      {label}
    </button>
  );
}
