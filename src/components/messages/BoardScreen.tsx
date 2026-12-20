"use client";

import { RefreshCw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type ButtonHTMLAttributes } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import { useTree } from "@/hooks/useMessages";
import { cn } from "@/lib/cn";
import { Announcements } from "./Announcements";
import { ChristmasTreeBoard } from "./ChristmasTreeBoard";
import { MessageComposer } from "./MessageComposer";
import { HomeBottomNavigation } from "../home/HomeBottomNavigation";
import { HomeHeader } from "../home/HomeHeader";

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
      <h1 className="sr-only">ต้นคริสต์มาส</h1>
      <HomeHeader
        className="mt-0"
        left={
          // 44px, so it is easy to tap.
          <Link
            href="/leaderboard"
            aria-label="อันดับ Gear ของทุกบ้าน"
            className="focus-visible:outline-neon-cyan flex size-11 items-center justify-center rounded-full focus-visible:outline-2"
          >
            <Image
              src="/images/board/trophy.svg"
              alt=""
              width={28}
              height={29}
            />
          </Link>
        }
      />

      <div className="px-6 pt-4">
        <Announcements />
      </div>

      <p className="text-body-sm text-plain-cream/80 px-6 pt-3 text-center">
        แตะของตกแต่งเพื่ออ่านข้อความ
      </p>

      <div className="flex flex-1 flex-col justify-center pt-3 pb-6">
        <ChristmasTreeBoard
          messages={messages}
          isLoading={isLoading}
          isError={isError && !data}
          onRetry={() => void refetch()}
          corner={
            <RefreshButton
              isRefreshing={isRefreshing}
              disabled={!data || isFetching}
              onClick={() => void handleRefresh()}
            />
          }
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
        <DecorateButton
          disabled={!data || hasPostedToday}
          onClick={() => setIsComposing(true)}
        />
      </footer>

      {/* Stays open until onClose: hasPostedToday turns true while sending. */}
      {isComposing && <MessageComposer onClose={() => setIsComposing(false)} />}
      <HomeBottomNavigation />
    </main>
  );
}

type RefreshButtonProps = {
  isRefreshing: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>;

// Figma "Refresh" (UI page, 707:3058), next to the star of the tree.
function RefreshButton({ isRefreshing, ...props }: RefreshButtonProps) {
  return (
    <button
      type="button"
      aria-busy={isRefreshing}
      className="text-button-lg text-plain-cream focus-visible:outline-neon-cyan flex flex-col items-center rounded-2xl transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
      {...props}
    >
      <span className="bg-plain-lavender flex size-11.5 items-center justify-center rounded-full">
        <RefreshCw
          aria-hidden
          className={cn("size-6", isRefreshing && "animate-spin")}
        />
      </span>
      Refresh
    </button>
  );
}

// Figma decorate button (UI page, 707:2884). The art reaches past the edge of
// the button, so it lies on top of it instead of inside.
// Below 360px the mascot is smaller, or it would cover the end of the text.
function DecorateButton({
  disabled,
  onClick,
}: Pick<ButtonHTMLAttributes<HTMLButtonElement>, "disabled" | "onClick">) {
  return (
    <div className="relative mb-30 w-full max-w-[354px]">
      <Button
        variant="lavender"
        disabled={disabled}
        onClick={onClick}
        className="peer w-full"
      >
        ตกแต่งต้นคริสต์มาส
      </Button>
      <Image
        src="/images/board/decorate-stars.webp"
        alt=""
        width={93}
        height={61}
        className="pointer-events-none absolute top-[-11px] left-[-24px] peer-disabled:opacity-50"
      />
      <Image
        src="/images/board/decorate-mascot.webp"
        alt=""
        width={167}
        height={109}
        className="pointer-events-none absolute top-[-27px] right-[-55px] max-w-none origin-right peer-disabled:opacity-50 max-[359px]:scale-75"
      />
    </div>
  );
}
