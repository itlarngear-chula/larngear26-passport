"use client";

import { LoaderCircle } from "lucide-react";
import Image from "next/image";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import type { TreeMessage } from "@/types/message";
import { DecorationMessagePopup } from "./DecorationMessagePopup";
import { MessageDecoration } from "./MessageDecoration";
import {
  TREE_HEIGHT,
  TREE_IMAGE,
  TREE_SLOTS,
  TREE_WIDTH,
  percent,
  placeMessages,
} from "./tree-layout";

const POPUP_DURATION_MS = 30_000;

export type ChristmasTreeBoardProps = {
  /** The camper's own message is the one with `isOwn`. Shows at most 12. */
  messages: Array<TreeMessage>;
  /** Messages already on the tree stay there while loading or on error. */
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  /** Top left corner, beside the star. An open message covers it. */
  corner?: ReactNode;
};

// Figma Christmas tree (UI page, 707:2107; empty tree 707:3171). Only the
// tree: the page adds the background, header and buttons around it.
// TODO: loading and error are not designed in Figma yet.
export function ChristmasTreeBoard({
  messages,
  isLoading = false,
  isError = false,
  onRetry,
  corner,
}: ChristmasTreeBoardProps) {
  const [openId, setOpenId] = useState<string | null>(null);

  // Opening another decoration runs the cleanup, so the time starts again.
  useEffect(() => {
    if (openId === null) return;
    const timer = setTimeout(() => setOpenId(null), POPUP_DURATION_MS);
    return () => clearTimeout(timer);
  }, [openId]);

  const placedMessages = placeMessages(messages);
  const isEmpty = placedMessages.length === 0;

  // A refresh can remove the open message. Forget it, or its popup would open
  // by itself when a later refresh brings the message back.
  const isOnTree = placedMessages.some(({ message }) => message.id === openId);
  if (openId !== null && !isOnTree) setOpenId(null);

  return (
    // Full width, so the glow is cut at the screen edge and not at the tree.
    // Tapping anything but a decoration closes the popup.
    <div className="w-full overflow-x-clip" onClick={() => setOpenId(null)}>
      <div
        className="relative isolate mx-auto w-full"
        style={{
          maxWidth: TREE_WIDTH,
          aspectRatio: `${TREE_WIDTH} / ${TREE_HEIGHT}`,
        }}
      >
        <Image
          src="/images/board/tree.png"
          alt="ต้นคริสต์มาส"
          width={TREE_IMAGE.width}
          height={TREE_IMAGE.height}
          loading="eager"
          className="pointer-events-none absolute max-w-none"
          style={{
            left: percent(TREE_IMAGE.left, TREE_WIDTH),
            top: percent(TREE_IMAGE.top, TREE_HEIGHT),
            width: percent(TREE_IMAGE.width, TREE_WIDTH),
            height: percent(TREE_IMAGE.height, TREE_HEIGHT),
          }}
        />

        {corner && <div className="absolute top-0 left-4">{corner}</div>}

        {placedMessages.map(({ message, slot }) => {
          const isOpen = message.id === openId;
          return (
            // Keyed by slot: the id of a new post changes once it is saved.
            <Fragment key={slot}>
              <MessageDecoration
                message={message}
                center={TREE_SLOTS[slot]}
                isOpen={isOpen}
                onClick={(event) => {
                  event.stopPropagation();
                  setOpenId(isOpen ? null : message.id);
                }}
              />
              {isOpen && (
                <DecorationMessagePopup
                  content={message.content}
                  center={TREE_SLOTS[slot]}
                />
              )}
            </Fragment>
          );
        })}

        {isEmpty && (isLoading || isError) && (
          <div className="absolute inset-0 flex items-center justify-center pt-15">
            {isLoading ? <LoadingCard /> : <ErrorCard onRetry={onRetry} />}
          </div>
        )}
      </div>
    </div>
  );
}

const cardStyle =
  "bg-base-white text-th-h4 text-base-black flex items-center rounded-[20px] shadow-[0_1px_10px_rgba(0,0,0,0.25)]";

function LoadingCard() {
  return (
    <p role="status" className={`${cardStyle} gap-2.5 px-4.5 py-3`}>
      <LoaderCircle aria-hidden className="text-background-500 animate-spin" />
      กำลังโหลด…
    </p>
  );
}

function ErrorCard({ onRetry }: Pick<ChristmasTreeBoardProps, "onRetry">) {
  return (
    <div className={`${cardStyle} flex-col gap-3.5 px-6 py-5`}>
      <p role="alert">โหลดต้นคริสต์มาสไม่สำเร็จ</p>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          ลองอีกครั้ง
        </Button>
      )}
    </div>
  );
}
