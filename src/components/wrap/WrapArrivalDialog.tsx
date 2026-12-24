"use client";

import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import { MessageDialog } from "@/components/messages/MessageDialog";
import { cn } from "@/lib/cn";
import { toHousePictureKey } from "@/lib/wrap/share-card";
import { HouseFlag } from "./HouseFlag";
import { letterFont } from "./letter-font";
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
      <h2
        className={cn(
          letterFont.className,
          "wi-title text-plain-cream text-center text-[30px] leading-[1.4]",
        )}
      >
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
          {/* Eyelet for the string of the tag below. */}
          <circle cx="140" cy="304" r="9" fill="#d98b5f" />
          <circle cx="140" cy="304" r="8.2" stroke="#fff" strokeOpacity=".35" />
          <circle cx="140" cy="304" r="4.8" fill="#4a3591" />
        </svg>
        <span
          className={cn(
            letterFont.className,
            "text-background-900 absolute top-60 left-7 max-w-34 -rotate-3 text-[19px] leading-[1.35]",
          )}
        >
          ถึง
          <br />
          บ้าน{houseName}
        </span>
        {pictureKey && (
          <>
            <span className="wi-stamp absolute right-5 bottom-4 block bg-white p-1.5">
              <HouseFlag pictureKey={pictureKey} width={47} />
            </span>
            {/* Stamped half on the envelope, half on the stamp. */}
            <svg
              aria-hidden
              viewBox="0 0 100 60"
              className="wi-postmark absolute right-17 bottom-7 h-15 w-25"
              fill="none"
              stroke="#2f2f86"
              strokeWidth="1.8"
            >
              <circle cx="70" cy="30" r="25" />
              <circle cx="70" cy="30" r="18" strokeWidth="1.2" />
              <path d="M4 20q9-6 18 0t20 0M4 30q9-6 18 0t20 0M4 40q9-6 18 0t20 0" />
              <text
                x="70"
                y="28"
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill="#2f2f86"
                stroke="none"
              >
                LG 26
              </text>
              <text
                x="70"
                y="39"
                textAnchor="middle"
                fontSize="7.5"
                fontWeight="600"
                fill="#2f2f86"
                stroke="none"
              >
                ธ.ค. 69
              </text>
            </svg>
          </>
        )}
      </Link>

      <div className="wi-actions relative -mt-4 flex w-full flex-col items-center">
        {/* A paper tag tied to the envelope. */}
        <Link
          href="/wrap"
          onClick={onOpen}
          className="wi-tag text-background-900 focus-visible:outline-neon-cyan relative block h-27 w-64 rounded-lg focus-visible:outline-3"
        >
          <svg
            aria-hidden
            viewBox="0 0 256 108"
            className="absolute inset-0 size-full overflow-visible"
            fill="none"
          >
            <path
              d="M46 35 21 57q-4 4-4 9v8q0 5 4 9l25 19q3 2 7 2l185-3q6 0 6-6l-2-55q0-6-6-6L53 32q-4 0-7 3Z"
              fill="#fff3c4"
              className="drop-shadow-[0_5px_7px_rgb(6_7_20/45%)]"
            />
            <path
              d="M56 41l173 1q4 0 4 4l2 43q0 4-4 4L56 95"
              stroke="#c58a4a"
              strokeOpacity=".55"
              strokeWidth="1.3"
              strokeDasharray="5 4"
            />
            <circle cx="39" cy="69" r="9" fill="#d98b5f" />
            <circle cx="39" cy="69" r="4.5" fill="#0b1a3f" />
            {/* The string: one end goes into the eyelet, the other one behind
                the envelope, so it stops at its edge. */}
            <path
              d="M39 69C24 58 22 36 44 27S96 20 108-8M39 69C40 52 50 42 68 36S98 24 104 8"
              stroke="#f7e3c0"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <span
            className={cn(
              letterFont.className,
              "absolute inset-x-0 top-11.5 pl-10 text-center text-[25px] leading-[1.9] whitespace-nowrap",
            )}
          >
            เปิดจดหมาย
          </span>
        </Link>
        <button
          type="button"
          onClick={onLater}
          className="text-plain-cream/85 focus-visible:outline-neon-cyan h-11 rounded-full px-6 text-[15px] focus-visible:outline-2"
        >
          ไว้ดูทีหลัง
        </button>
      </div>
    </MessageDialog>,
    document.body,
  );
}
