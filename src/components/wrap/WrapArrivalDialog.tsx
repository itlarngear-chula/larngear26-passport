"use client";

import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import { MessageDialog } from "@/components/messages/MessageDialog";
import { toHousePictureKey } from "@/lib/wrap/share-card";
import "./wrap-invite.css";

export interface WrapArrivalDialogProps {
  houseName: string;
  houseThemeKey: string | null;
  onOpen: () => void;
  onLater: () => void;
}

/**
 * Tells a camper, once, that the Wrap is out: an envelope addressed to their
 * house drops in and its letter slides up. Same envelope as the keepsake card.
 */
export function WrapArrivalDialog({
  houseName,
  houseThemeKey,
  onOpen,
  onLater,
}: WrapArrivalDialogProps) {
  const pictureKey = toHousePictureKey(houseThemeKey);

  // In <body>, so the bottom navigation of Home does not cover it.
  return createPortal(
    <MessageDialog
      label={`มีจดหมายถึงบ้าน${houseName}`}
      onClose={onLater}
      hasBackdrop
      className="max-w-[360px] items-center overflow-x-hidden rounded-none border-0 bg-transparent px-2 py-4"
    >
      {/* Darker than the usual backdrop: there is no card behind the text. */}
      <div aria-hidden className="bg-background-900/65 fixed inset-0 -z-10" />
      <h2 className="wi-title font-th-decorative text-plain-cream text-center text-[30px] leading-[1.4] font-bold">
        มีจดหมายถึงบ้าน{houseName}
      </h2>

      {/* A tap on the envelope opens it too; the button below is the one for
          keyboards and screen readers. */}
      <Link
        href="/wrap"
        onClick={onOpen}
        aria-hidden
        tabIndex={-1}
        className="wi-envelope relative mt-1 block h-82 w-80"
      >
        <svg
          viewBox="0 0 320 328"
          className="absolute inset-0 size-full"
          fill="none"
        >
          <path
            d="M8 172 150 50q10-9 20 0L312 172V300H8Z"
            fill="#a78fe6"
            stroke="#c9b6f5"
            strokeWidth="2"
          />
        </svg>

        <span className="wi-letter absolute top-5 left-9 block h-66 w-62">
          <span className="wi-ruled text-background-900 block size-full rounded-sm bg-[#fff8e6] px-6 pt-6 shadow-[0_6px_18px_rgb(8_10_40/35%)]">
            <span className="font-en-decorative block text-[40px] leading-none text-[#3f3f95]">
              Larngear
            </span>
            <span className="font-en-display block text-[44px] leading-none font-bold whitespace-nowrap">
              WRAP <span className="text-[#e27eb4]">26</span>
            </span>
            <span className="mt-3 block text-[16px] leading-[1.6] font-medium">
              4 วันที่เราอยู่ด้วยกัน
              <br />
              พี่ ๆ เก็บมาให้ดูแล้วนะ
            </span>
          </span>
          <Image
            src="/images/wrap/v2/crab.png"
            alt=""
            width={78}
            height={55}
            className="absolute -top-8 right-3 h-auto w-19.5"
          />
        </span>

        <Image
          src="/images/wrap/v2/cat.png"
          alt=""
          width={104}
          height={70}
          className="wi-cat absolute top-48 left-27 h-auto w-26"
        />

        <svg
          viewBox="0 0 320 328"
          className="absolute inset-0 size-full"
          fill="none"
        >
          <defs>
            <linearGradient id="wi-pocket" x1="0" y1="170" x2="0" y2="322">
              <stop stopColor="#d3c0f8" />
              <stop offset="1" stopColor="#a487e6" />
            </linearGradient>
          </defs>
          <path
            d="M8 172 152 246q8 4 16 0L312 172V312q0 8-8 8H16q-8 0-8-8Z"
            fill="url(#wi-pocket)"
          />
          <path
            d="M8 172 152 246q8 4 16 0L312 172"
            stroke="#fff"
            strokeOpacity=".75"
            strokeWidth="2"
          />
          <path
            d="M12 318 140 240M308 318 180 240"
            stroke="#fff"
            strokeOpacity=".3"
            strokeWidth="1.5"
          />
          {/* Postmark over the edge of the stamp. */}
          <g stroke="#3f3f95" strokeOpacity=".6" strokeWidth="1.6">
            <circle cx="205" cy="272" r="21" />
            <circle cx="205" cy="272" r="15" />
            <path d="M160 262q7-5 14 0t14 0M160 271q7-5 14 0t14 0M160 280q7-5 14 0t14 0" />
          </g>
        </svg>
        <span className="font-th-decorative text-background-900 absolute top-64 left-7 max-w-34 -rotate-3 text-[19px] leading-[1.35] font-bold">
          ถึง
          <br />
          บ้าน{houseName}
        </span>
        {pictureKey && (
          <span className="wi-stamp absolute top-56 right-5 flex h-20 w-17 rotate-6 items-center justify-center bg-white p-2">
            <span className="flex size-full items-center justify-center bg-[#3d3b8f]">
              <Image
                src={`/images/houses/${pictureKey}.png`}
                alt=""
                width={48}
                height={48}
                className="size-12 object-contain"
              />
            </span>
          </span>
        )}
      </Link>

      <div className="wi-actions mt-4 flex w-full max-w-75 flex-col items-center gap-1">
        <Link
          href="/wrap"
          onClick={onOpen}
          className="bg-neon-yellow text-background-900 focus-visible:outline-neon-cyan flex h-14 w-full items-center justify-center rounded-full text-[18px] font-bold shadow-[0_5px_0_#c9a92b] transition-transform focus-visible:outline-3 focus-visible:outline-offset-4 active:translate-y-1 active:shadow-[0_1px_0_#c9a92b]"
        >
          เปิดจดหมาย
        </Link>
        <button
          type="button"
          onClick={onLater}
          className="text-plain-cream focus-visible:outline-neon-cyan mt-1 h-11 rounded-full px-6 text-[15px] underline underline-offset-4 focus-visible:outline-2"
        >
          ไว้ดูทีหลัง
        </button>
      </div>
    </MessageDialog>,
    document.body,
  );
}
