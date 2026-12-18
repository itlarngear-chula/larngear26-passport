"use client";

import Image from "next/image";
import { useAuth } from "@/hooks/useAuth";
import { useIsCamper } from "@/hooks/useProfile";
import { HomeBottomNavigation } from "./HomeBottomNavigation";
import { HomeFaqSection } from "./HomeFaqSection";
import { HomeHeader } from "./HomeHeader";
import LoginButton from "./LoginButton";
import { HomeSponsorsSection } from "./HomeSponsorsSection";

export function HomePageContent() {
  const { status } = useAuth();
  const isCamper = useIsCamper();
  const showLogin = !isCamper && status === "unauthenticated";

  return (
    <>
      <div
        className={`relative z-10 mx-auto flex min-h-full w-full flex-1 flex-col items-center ${
          isCamper ? "pb-32" : ""
        }`}
      >
        {isCamper && <HomeHeader />}

        {/* Hero: top at y=204 in Figma (header is 56px tall for campers) */}
        <section
          className={`relative z-10 flex w-full flex-col items-center gap-6 px-6 text-center ${
            isCamper ? "mt-[148px]" : "mt-[204px]"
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
            <p className="text-th-display text-plain-cream">
              ค่ายลานเกียร์ครั้งที่ 26
            </p>
            <p className="text-th-accent text-plain-cream">
              22-25 ธันวาคม 2569
            </p>
          </div>
        </section>

        {/* Login button: 354×56, 165px below the hero */}
        {showLogin && (
          <div className="mt-[165px] w-full px-6">
            <LoginButton />
          </div>
        )}

        {/* FAQs: 175px below the button (396px below the hero when there is no button) */}
        <div className={`w-full ${showLogin ? "mt-[175px]" : "mt-[396px]"}`}>
          <HomeFaqSection />
        </div>

        {/* Sponsors: 124px below the FAQ section */}
        <div className="absolute bottom-0 left-1/2 h-auto w-full -translate-x-1/2">
          <HomeSponsorsSection />
        </div>
      </div>
      <div className="w-full">{isCamper && <HomeBottomNavigation />}</div>
    </>
  );
}
