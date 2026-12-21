/* eslint-disable @next/next/no-img-element */
"use client";

import { useRouter } from "next/navigation";
import { Home, Loader2 } from "lucide-react";
import { WordleGameFlow } from "@/components/wordle/screens/WordleGameFlow";
import { WordleHeader } from "@/components/wordle/screens/WordleHeader";
import { WordleOrnateCard } from "@/components/wordle/screens/WordleOrnateCard";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { resolveAvatarUrl } from "@/lib/camper/avatar-keys";

/**
 * Camper Wordle mini-game route (`/games/wordle`, IT-12-FE-04 / IT-217).
 * Enforces the camper house assignment check and delegates session expiry
 * to `Providers.tsx` (`SessionExpiredModal`).
 */
export default function CamperWordlePage() {
  const router = useRouter();
  const { user, status } = useAuth();
  const { data: profileData } = useProfile();

  // The name the camper set in their profile comes first, as in the Home header.
  const camperName =
    user?.role === "camper"
      ? profileData?.profile.displayName ||
        profileData?.profile.nickname ||
        user.nickname ||
        user.firstName ||
        user.lgId
      : "น้องค่าย";
  // No picture yet, or not a camper: the default picture (Capricorn).
  const camperAvatarUrl = resolveAvatarUrl(profileData?.profile.avatarKey);

  if (status === "loading") {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-[#040a1d] sm:p-4">
        <div className="bg-background-800 text-plain-cream relative flex min-h-dvh w-full max-w-[402px] flex-col items-center justify-center overflow-hidden sm:min-h-[780px] sm:rounded-[32px] sm:shadow-2xl">
          <img
            src="/images/wordle/bg-sky.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover select-none"
          />
          <div
            role="status"
            className="relative z-10 flex flex-col items-center gap-3"
          >
            <Loader2
              className="text-plain-cream h-9 w-9 animate-spin"
              aria-hidden="true"
            />
            <p className="bg-background-900/65 rounded-full px-4 py-1.5 text-sm font-medium">
              กำลังตรวจสอบข้อมูลน้อง…
            </p>
          </div>
        </div>
      </div>
    );
  }

  // House assignment guard (campers without a house cannot earn house Gear or play)
  if (user?.role === "camper" && !user.houseId) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-[#040a1d] sm:p-4">
        <div className="bg-background-800 text-plain-cream relative flex min-h-dvh w-full max-w-[402px] flex-col overflow-hidden sm:min-h-[780px] sm:rounded-[32px] sm:shadow-2xl">
          <img
            src="/images/wordle/bg-sky.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover select-none"
          />
          <WordleHeader
            camperName={camperName}
            camperAvatarUrl={camperAvatarUrl}
            onBackToGames={() => router.push("/games")}
          />
          <div className="relative z-10 flex flex-1 items-center justify-center px-4 pb-8">
            <WordleOrnateCard variant="compact">
              <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#e1c3fd]/45 text-[#7f26ba]">
                  <Home className="h-6 w-6" aria-hidden="true" />
                </div>
                <h1 className="text-xl font-bold text-[#80329f]">
                  ยังไม่ได้รับการจัดสรรบ้าน
                </h1>
                <p className="text-sm leading-relaxed text-[#914fac]">
                  บัญชีของคุณยังไม่ได้รับการจัดสรรบ้าน
                  กรุณาติดต่อพี่สตาฟก่อนเริ่มเล่นเกม Wordle
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="mt-4 inline-flex h-[42px] min-w-[148px] items-center justify-center rounded-full bg-gradient-to-b from-[#e6d5f9] to-[#e2a0f8] px-6 text-sm font-semibold text-[#7f26ba] shadow-sm transition hover:brightness-95"
              >
                กลับหน้าหลัก
              </button>
            </WordleOrnateCard>
          </div>
        </div>
      </div>
    );
  }

  return (
    <WordleGameFlow
      camperName={camperName}
      camperAvatarUrl={camperAvatarUrl}
      onBackToGames={() => router.push("/games")}
      onBackHome={() => router.push("/")}
    />
  );
}
