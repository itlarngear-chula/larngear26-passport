"use client";

import Image from "next/image";
import { useAuth } from "@/hooks/useAuth";
import { useIsCamper } from "@/hooks/useProfile";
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
      <div
        className={`relative z-10 mx-auto flex min-h-full w-full flex-1 flex-col items-center justify-between overflow-hidden`}
      >
        {isCamper && <HomeHeader />}

        {/* Hero: top at y=204 in Figma (header is 56px tall for campers) */}
        <section
          className={`relative z-10 flex w-full flex-col items-center gap-6 px-6 text-center ${isCamper ? "mt-[148px]" : "mt-[204px]"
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
                wrapping "26" onto its own line (full 40px from about 425px wide). */}
            <p className="text-th-display text-plain-cream text-[clamp(1.75rem,9.4vw,2.5rem)] whitespace-nowrap">
              ค่ายลานเกียร์ครั้งที่ 26
            </p>
            <p className="text-th-accent text-plain-cream">
              22-25 ธันวาคม 2569
            </p>
          </div>
        </section>
        {isCamper &&
          <div className="mt-16 mb-6 w-full">
            <HomeWrapEntry />
          </div>
        }
        {isCamper && (
          <div className="mb-16 w-full px-6">
            <LeaderboardEntryCard />
          </div>
        )}
        {/* {isCamper && <HomeWrapEntry />} */}

        {/* Login button: 354×56, 165px below the hero */}
        {showLogin && (
          <div className="my-[100px] w-full px-6">
            <LoginButton />
          </div>
        )}

        {/* FAQs: 175px below the button (396px below the hero when there is no button) */}
        <div>
          <HomeFaqSection />
        </div>

        {/* Sponsors: 124px below the FAQ section */}
        <div className="w-full">
          <HomeSponsorsSection />
        </div>
      </div>
      <div className="w-full">{isCamper && <HomeBottomNavigation />}</div>
    </>
  );
}
