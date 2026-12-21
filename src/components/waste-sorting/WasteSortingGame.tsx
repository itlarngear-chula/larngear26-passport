"use client";

import Image from "next/image";
import { preload } from "react-dom";
import { WASTE_ITEMS } from "@/config/waste-sorting";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { resolveAvatarUrl } from "@/lib/camper/avatar-keys";
import { BinRow } from "./BinRow";
import { GameHud } from "./GameHud";
import { HowToPlayCard } from "./HowToPlayCard";
import { PlayField } from "./PlayField";
import { ResultCard } from "./ResultCard";
import { StartCard } from "./StartCard";
import { useWasteSortingGame } from "./useWasteSortingGame";

/**
 * Figma "Trash game" (658:4608).
 *
 * The game keeps the shape of the 402x736 design and grows with the screen.
 * Inside it, one spacing unit is one Figma pixel: `w-380` is 380px in Figma,
 * and text sizes are written as `text-[length:--spacing(28)]`.
 */
export function WasteSortingGame() {
  const { user } = useAuth();
  const { data } = useProfile();
  const {
    state,
    plays,
    canStart,
    start,
    openInstructions,
    closeInstructions,
    score,
    save,
  } = useWasteSortingGame();
  const { phase } = state;

  // Loaded while the start screen is open, so no picture shows up late.
  const itemNames = WASTE_ITEMS.map(({ id }) => id);
  for (const name of ["card-tall", "card-result", ...itemNames])
    preload(`/images/waste-sorting/${name}.webp`, { as: "image" });

  return (
    // touch-none: pulling down must not reload the page and lose the round.
    <div className="@container mx-auto h-dvh w-full max-w-[calc(100dvh*402/736)] touch-none">
      <div className="relative flex h-full items-center justify-center overflow-hidden select-none [--spacing:calc(100cqw/402)]">
        <Image
          src="/images/waste-sorting/background.webp"
          alt=""
          fill
          priority
          sizes="(min-width: 640px) 60vh, 100vw"
          className="object-cover"
        />
        <GameHud
          score={state.score}
          secondsLeft={state.secondsLeft}
          // The name the camper set in their profile, as in the Home header.
          nickname={
            data?.profile.displayName ??
            data?.profile.nickname ??
            (user?.role === "camper" ? user.nickname : null)
          }
          isPlaying={phase === "playing"}
          avatarUrl={resolveAvatarUrl(data?.profile.avatarKey)}
        />
        <BinRow />

        {/* The game is dimmed whenever no round is running. */}
        {phase !== "playing" && (
          <div className="pointer-events-none absolute inset-0 bg-[#d9d9d9]/65" />
        )}

        {/* Stays in the page behind the instructions, so closing them can
            give focus back to the button that opened them. */}
        {(phase === "idle" || phase === "instructions") && (
          <StartCard
            plays={plays}
            canStart={canStart}
            hasStartFailed={state.hasStartFailed}
            isHidden={phase === "instructions"}
            onStart={start}
            onOpenInstructions={openInstructions}
          />
        )}
        {phase === "instructions" && (
          <HowToPlayCard onClose={closeInstructions} />
        )}
        {phase === "countdown" && (
          <p
            role="status"
            className="relative mb-34 text-[length:--spacing(45)] text-white [text-shadow:0_4px_4px_#49096740]"
          >
            {/* Stays on 1 while the server starts the round. */}
            {Math.max(1, state.count)}
          </p>
        )}
        {phase === "playing" && (
          <PlayField endsAt={state.endsAt} onScore={score} />
        )}
        {(phase === "round-result" || phase === "completed") && (
          <ResultCard
            score={state.score}
            save={save}
            plays={plays}
            canContinue={canStart}
            onContinue={start}
          />
        )}
      </div>
    </div>
  );
}
