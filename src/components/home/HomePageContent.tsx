"use client";

import Image from "next/image";
import { useAuth } from "@/hooks/useAuth";
import { useIsCamper } from "@/hooks/useProfile";
import { FaqBackground } from "./HomeBackground";
import { HomeBottomNavigation } from "./HomeBottomNavigation";
import { HomeFaqSection } from "./HomeFaqSection";
import { HomeHeader } from "./HomeHeader";
import LoginButton from "./LoginButton";
import { HomeSponsorsSection } from "./HomeSponsorsSection";
import { LeaderboardEntryCard } from "../leaderboard/LeaderboardEntryCard";
import { HomeWrapEntry } from "./HomeWrapEntry";

export function HomePageContent() {
  const { status } = useAuth();
  const isCamper = useIsCamper();
  const showLogin = !isCamper && status === "unauthenticated";

  return (
    <>
      <div className="relative z-10 mx-auto flex min-h-full w-full flex-1 flex-col items-center">
        {/* Wide screens: as wide as the page, as on Games and the board. It is
            centred, so it reaches past both sides of the column. */}
        {isCamper && (
          <HomeHeader className="mt-0 md:w-[100cqw] md:max-w-none md:shrink-0" />
        )}

        {/* Hero: y=204 in Figma, which has a 62px status bar on top. Campers
            also have the 56px header. */}
        <section
          className={`relative z-10 flex w-full flex-col items-center gap-6 px-6 text-center ${
            isCamper ? "mt-[86px] mb-[86px]" : "mt-[142px]"
          }`}
        >
          <Image
            src="/images/home/lg26-logo.png"
            alt=""
            priority
            width={309}
            height={192}
          />
          <div className="flex flex-col items-center gap-2">
            {/* One line on every phone: shrink with the viewport instead of
                wrapping "26" onto its own line (full 40px from about 380px wide). */}
            <p className="text-th-display text-plain-cream text-[clamp(1.75rem,10.5vw,2.5rem)] whitespace-nowrap">
              ค่ายลานเกียร์ครั้งที่ 26
            </p>
            <p className="text-th-accent text-plain-cream">
              22-25 ธันวาคม 2569
            </p>
          </div>
        </section>
        {isCamper && <HomeWrapEntry />}
        {isCamper && (
          <div className="mt-16 mb-16 w-full px-6">
            <LeaderboardEntryCard />
          </div>
        )}

        {/* Login button: 354×56, 165px below the hero and 175px above the FAQs */}
        {showLogin && (
          <div className="mt-[165px] mb-[175px] w-full px-6">
            <LoginButton />
          </div>
        )}

        {/* Sponsors start 124px below the FAQs */}
        <div className="relative w-full pb-[124px]">
          <FaqBackground />
          <HomeFaqSection />
        </div>

        <div className="w-full">
          <HomeSponsorsSection />
        </div>
      </div>
      <div className="w-full">{isCamper && <HomeBottomNavigation />}</div>
    </>
  );
}
