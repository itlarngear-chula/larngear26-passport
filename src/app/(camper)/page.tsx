import type { Metadata } from "next";
import { HomeBackground, HomeWideSky } from "@/components/home/HomeBackground";
import { HomePageContent } from "@/components/home/HomePageContent";

export const metadata: Metadata = {
  title: "Home | LG26 Passport",
};

export default function HomePage() {
  // clip: the sky behind the FAQs and the sponsors is as wide as the screen,
  // which can be wider than the page because of the scrollbar.
  // md:@container: lets the header measure the page with cqw (no scrollbar).
  return (
    <main className="relative isolate flex min-h-dvh justify-center overflow-x-clip md:@container">
      <div aria-hidden className="bg-background-900 fixed inset-0 z-0" />
      <HomeWideSky />
      <div className="relative z-10 flex min-h-dvh w-full max-w-[480px] flex-col">
        <HomeBackground />
        <HomePageContent />
      </div>
    </main>
  );
}
