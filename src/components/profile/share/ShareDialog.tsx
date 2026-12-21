"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { MessageDialog } from "@/components/messages/MessageDialog";
import { Button } from "@/components/ui/Button";
import { useMyBadges } from "@/hooks/useBadges";
import { useHouseTheme } from "@/hooks/useHouseTheme";
import { cn } from "@/lib/cn";
import type { CamperProfileResponse } from "@/types/camper";
import {
  canShareImage,
  createShareImage,
  downloadImage,
  shareImage,
} from "./share-image";

type ShareDialogProps = {
  data: CamperProfileResponse;
  avatarUrl: string;
  onClose: () => void;
};

/**
 * Shows the camper's share card, to send to another app or save. Not in
 * Figma, which only has the card: the frame is the one of the edit popup.
 * Mount it to open it.
 *
 * The picture is made before the camper taps "แชร์", because iOS opens the
 * share sheet only right after a tap.
 */
export function ShareDialog({ data, avatarUrl, onClose }: ShareDialogProps) {
  const { theme } = useHouseTheme();
  const badges = useMyBadges();
  const image = useQuery({
    queryKey: [
      "profile",
      "share-image",
      data,
      avatarUrl,
      theme.key,
      badges.data,
    ],
    queryFn: () =>
      createShareImage({
        data,
        avatarUrl,
        theme,
        badges: badges.data?.badges ?? [],
      }),
    enabled: badges.data !== undefined,
    // Make it once per opening, also when offline, and then forget it.
    networkMode: "always",
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  });

  const file = image.data?.file;
  const canShare = canShareImage();
  const isLoading = badges.data ? image.isFetching : badges.isFetching;
  const hasFailed = !image.data && !isLoading;

  return (
    <MessageDialog
      label="แชร์โปรไฟล์"
      onClose={onClose}
      hasBackdrop
      className="bg-background-700 max-w-[354px] rounded-2xl border-0 py-0"
    >
      <div className="relative isolate flex flex-col gap-4 p-6">
        <Image
          src="/images/profile/popup.webp"
          alt=""
          fill
          sizes="354px"
          className="-z-1 object-cover opacity-20"
        />
        <h2 className="text-th-h2 text-base-white">แชร์โปรไฟล์</h2>

        {/* As wide as a 9:16 picture that is 60% of the screen high. */}
        <div className="bg-background-900 text-button text-plain-cream mx-auto flex aspect-9/16 w-full max-w-[33.75dvh] flex-col items-center justify-center gap-4 overflow-hidden rounded-lg text-center">
          {image.data && (
            // eslint-disable-next-line @next/next/no-img-element -- a data URL
            <img
              src={image.data.url}
              alt="การ์ดโปรไฟล์ของคุณ"
              className="size-full"
            />
          )}
          {isLoading && <p role="status">กำลังเตรียมรูป…</p>}
          {hasFailed && (
            <>
              <p role="alert">เตรียมรูปไม่สำเร็จ</p>
              <Button
                size="sm"
                onClick={() =>
                  void (badges.data ? image.refetch() : badges.refetch())
                }
              >
                ลองอีกครั้ง
              </Button>
            </>
          )}
        </div>

        <div className="flex gap-2">
          <Button size="md" onClick={onClose} className="flex-1 px-3">
            ปิด
          </Button>
          <Button
            variant={canShare ? "navy" : "lavender"}
            size="md"
            disabled={!file}
            onClick={() => file && downloadImage(file)}
            className={cn(
              "flex-1 px-3 whitespace-nowrap",
              !canShare && "text-neon-navy",
            )}
          >
            บันทึกรูป
          </Button>
          {canShare && (
            <Button
              variant="lavender"
              size="md"
              disabled={!file}
              onClick={() => file && void shareImage(file)}
              className="text-neon-navy flex-1 px-3"
            >
              แชร์
            </Button>
          )}
        </div>
      </div>
    </MessageDialog>
  );
}
