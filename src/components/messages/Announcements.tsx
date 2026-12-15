"use client";

import { Megaphone, X } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import type { Announcement } from "@/types/announcement";
import { MessageDialog } from "./MessageDialog";

const DATE_FORMAT = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Bangkok",
});

const BAR_STYLE =
  "bg-base-white/10 text-body text-plain-cream focus-visible:outline-neon-cyan mx-auto flex min-h-11 w-full max-w-[354px] items-center gap-2 rounded-full px-4 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 [&_svg]:size-5 [&_svg]:shrink-0";

/**
 * Admin announcements on the board: a bar with the newest one, which opens
 * the full list. Shows nothing when there are none. Not in Figma yet.
 */
export function Announcements() {
  const { data, isError, isFetching, refetch } = useAnnouncements();
  const [isOpen, setIsOpen] = useState(false);

  if (!data) {
    if (!isError) return null;
    return (
      <button
        type="button"
        disabled={isFetching}
        onClick={() => void refetch()}
        className={BAR_STYLE}
      >
        <Megaphone aria-hidden />
        โหลดประกาศไม่สำเร็จ แตะเพื่อลองอีกครั้ง
      </button>
    );
  }

  return (
    <>
      {data.length > 0 && (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setIsOpen(true)}
          className={BAR_STYLE}
        >
          <Megaphone aria-hidden />
          <span className="sr-only">ประกาศล่าสุด:</span>
          <span className="min-w-0 flex-1 truncate">{data[0].content}</span>
          <span className="text-caption shrink-0">
            ดูทั้งหมด ({data.length})
          </span>
        </button>
      )}
      {isOpen && (
        <MessageDialog
          label="ประกาศ"
          onClose={() => setIsOpen(false)}
          hasBackdrop
        >
          <IconButton
            label="ปิด"
            icon={<X />}
            onClick={() => setIsOpen(false)}
            className="absolute top-1 right-1 z-1"
          />
          <h2 className="text-th-h2 text-background-900 text-center">ประกาศ</h2>
          {data.length === 0 ? (
            <p className="text-body text-background-900 mt-4 text-center">
              ยังไม่มีประกาศ
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-3 px-5">
              {data.map((announcement) => (
                <AnnouncementItem
                  key={announcement.id}
                  announcement={announcement}
                />
              ))}
            </ul>
          )}
        </MessageDialog>
      )}
    </>
  );
}

function AnnouncementItem({ announcement }: { announcement: Announcement }) {
  const { content, createdAt, editedAt, isBroadcast } = announcement;
  return (
    <li className="bg-plain-sky/30 text-background-900 rounded-lg px-4 py-3">
      <p className="text-caption font-semibold">
        {isBroadcast ? "ถึงทุกบ้าน" : "ถึงบ้านของคุณ"}
      </p>
      <p className="text-body mt-1 wrap-anywhere whitespace-pre-line">
        {content}
      </p>
      <p className="text-body-sm text-background-900/75 mt-1">
        <time dateTime={createdAt}>
          {DATE_FORMAT.format(new Date(createdAt))}
        </time>
        {editedAt && " · แก้ไขแล้ว"}
      </p>
    </li>
  );
}
