"use client";

import { Pencil, Trash2, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/cn";
import type { AdminMessage, MessageTarget } from "@/types/message";
import { DecorationCard, decorationName } from "../DecorationPicker";
import { MessageDialog } from "../MessageDialog";
import { AdminMessageIcon } from "./AdminMessageIcon";
import {
  formatMessageTime,
  kindLabel,
  targetLabel,
} from "./admin-message-format";
import { SECONDARY_BUTTON_STYLE } from "./admin-styles";

export type AdminMessageDetailDialogProps = {
  message: AdminMessage;
  targets: ReadonlyArray<MessageTarget> | undefined;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

/** Everything about one message, with the decoration as campers see it. */
export function AdminMessageDetailDialog({
  message,
  targets,
  onClose,
  onEdit,
  onDelete,
}: AdminMessageDetailDialogProps) {
  const isDeleted = message.deletedAt !== null;

  return (
    <MessageDialog
      label="รายละเอียดข้อความ"
      onClose={onClose}
      hasBackdrop
      className="max-w-md px-6"
    >
      <IconButton
        label="ปิด"
        icon={<X />}
        onClick={onClose}
        className="absolute top-1 right-1 z-1"
      />
      <h2 className="text-th-h2 text-background-900 pr-10">
        รายละเอียดข้อความ
      </h2>

      <div className="mt-4 flex justify-center">
        {message.decoration ? (
          <DecorationCard decoration={message.decoration} />
        ) : (
          <AdminMessageIcon message={message} className="size-[107px]" />
        )}
      </div>

      <dl className="text-body mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <Detail term="ผู้เขียน">{message.author.displayName}</Detail>
        <Detail term="ประเภท">
          {message.decoration
            ? `${kindLabel(message)} (${decorationName(message.decoration)})`
            : kindLabel(message)}
        </Detail>
        <Detail term="แสดงที่">{targetLabel(message, targets)}</Detail>
        <Detail term="โพสต์เมื่อ">
          {formatMessageTime(message.createdAt)}
        </Detail>
        {message.editedAt && (
          <Detail term="แก้ไขเมื่อ">
            {formatMessageTime(message.editedAt)}
          </Detail>
        )}
        {message.deletedAt && (
          <Detail term="ลบเมื่อ" className="text-status-error">
            {formatMessageTime(message.deletedAt)}
          </Detail>
        )}
      </dl>

      {/* Scrolls, because a message can have many line breaks. */}
      <p className="bg-plain-sky/30 text-body text-base-black mt-4 max-h-48 overflow-y-auto rounded-lg px-4 py-3 wrap-anywhere whitespace-pre-line">
        {message.content}
      </p>

      {isDeleted ? (
        <p className="text-body-sm text-background-900/60 mt-3">
          ข้อความนี้ถูกลบแล้ว ผู้เข้าค่ายจะไม่เห็นอีก
        </p>
      ) : (
        <div className="mt-5 flex gap-3">
          <Button
            size="md"
            leftIcon={<Trash2 />}
            onClick={onDelete}
            className="bg-status-error text-base-white flex-1 px-3"
          >
            ลบ
          </Button>
          <Button
            size="md"
            leftIcon={<Pencil />}
            onClick={onEdit}
            className={cn(SECONDARY_BUTTON_STYLE, "flex-1 px-3")}
          >
            แก้ไข
          </Button>
        </div>
      )}
    </MessageDialog>
  );
}

function Detail({
  term,
  className,
  children,
}: {
  term: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <>
      <dt className="text-background-900/60">{term}</dt>
      <dd className={cn("text-background-900 wrap-anywhere", className)}>
        {children}
      </dd>
    </>
  );
}
