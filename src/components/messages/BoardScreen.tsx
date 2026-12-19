"use client";

import { ChevronLeft, RefreshCw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { useAuth } from "@/hooks/useAuth";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import { useTree } from "@/hooks/useMessages";
import { cn } from "@/lib/cn";
import { Announcements } from "./Announcements";
import { ChristmasTreeBoard } from "./ChristmasTreeBoard";
import { MessageComposer } from "./MessageComposer";
import { HomeBottomNavigation } from "../home/HomeBottomNavigation";

const REFRESH_FAILED_MESSAGE = "รีเฟรชไม่สำเร็จ กรุณาลองอีกครั้ง";

/**
 * The camper Message Board (IT-143): today's shared Christmas tree, Refresh,
 * Admin announcements, and the composer. One tree for the whole camp, per docs/api/messages.md;
 * the API checks the camper session, so there is no house filter here.
 *
 * A post is final (no edit or delete for campers), as the composer's confirm
 * step tells them.
 */
export function BoardScreen() {
  const { status } = useAuth();
  const { data, isFetching, isError, refetch } = useTree();
  const { refetch: refetchAnnouncements } = useAnnouncements();
  const [isComposing, setIsComposing] = useState(false);

  const messages = data?.messages ?? [];
  const isLoading = status === "loading" || (isFetching && !data);
  const isEmpty = data !== undefined && messages.length === 0;
  const hasPostedToday = data?.hasPostedToday === true;
  const isRefreshing = isFetching && data !== undefined;

  async function handleRefresh() {
    const [result, announcements] = await Promise.all([
      refetch(),
      refetchAnnouncements(),
    ]);
    // With a tree on screen the board keeps it, so say the refresh failed.
    if ((result.isError && data) || announcements.isError)
      toast.error(REFRESH_FAILED_MESSAGE);
  }

  return (
    // bg-background-900 shows until the sky loads; its top is that navy too.
    <main className="bg-background-900 relative isolate flex min-h-dvh flex-1 flex-col overflow-x-clip">
      {/* Figma night sky. Covers the page; the moon and stars stay at the top. */}
      <Image
        src="/images/board/sky.jpg"
        alt=""
        fill
        loading="eager"
        sizes="100vw"
        className="pointer-events-none -z-10 object-cover object-top"
      />
      <header className="flex items-center justify-between px-2 pt-2">
        <Link
          href="/"
          aria-label="กลับหน้าหลัก"
          className="text-plain-cream focus-visible:outline-neon-cyan inline-flex size-12 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 [&_svg]:size-8"
        >
          <ChevronLeft />
        </Link>
        <h1 className="text-th-h2 text-plain-cream">ต้นคริสต์มาส</h1>
        <IconButton
          label={isRefreshing ? "กำลังรีเฟรช" : "รีเฟรช"}
          icon={<RefreshCw className={cn(isRefreshing && "animate-spin")} />}
          disabled={!data || isFetching}
          onClick={() => void handleRefresh()}
          className="text-plain-cream"
        />
      </header>

      <p className="text-body-sm text-plain-cream/80 px-6 pt-1 text-center">
        แตะของตกแต่งเพื่ออ่านข้อความ
      </p>

      <div className="px-6 pt-4">
        <Announcements />
      </div>

      <div className="flex flex-1 flex-col justify-center pt-16 pb-6">
        <ChristmasTreeBoard
          messages={messages}
          isLoading={isLoading}
          isError={isError && !data}
          onRetry={() => void refetch()}
        />
      </div>

      <footer className="flex flex-col items-center gap-3 px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
        {isEmpty && (
          <p role="status" className="text-body text-plain-cream text-center">
            วันนี้ยังไม่มีใครตกแต่งต้นคริสต์มาส
            {!hasPostedToday && (
              <>
                <br />
                มาเป็นคนแรกกันเถอะ!
              </>
            )}
          </p>
        )}
        {hasPostedToday && (
          <p className="text-body text-plain-cream text-center">
            วันนี้คุณตกแต่งแล้ว พรุ่งนี้มาตกแต่งใหม่ได้นะ
          </p>
        )}
        <Button
          variant="ctaCream"
          disabled={!data || hasPostedToday}
          onClick={() => setIsComposing(true)}
          className="mb-30 w-full max-w-[354px]"
        >
          ตกแต่งต้นคริสต์มาส
        </Button>
      </footer>

      {/* Stays open until onClose: hasPostedToday turns true while sending. */}
      {isComposing && <MessageComposer onClose={() => setIsComposing(false)} />}
      <HomeBottomNavigation />
    </main>
  );
}
