import type { Metadata } from "next";
import { HomeBackground } from "@/components/home/HomeBackground";
import { HomePageContent } from "@/components/home/HomePageContent";

export const metadata: Metadata = {
  title: "Home | LG26 Passport",
};

export default function HomePage() {
  return (
    <main className="relative isolate flex min-h-dvh justify-center">
      <div aria-hidden className="bg-background-900 fixed inset-0 z-0" />
      <div className="relative z-10 flex aspect-[402/2285] min-h-dvh w-full max-w-[402px] flex-col">
        <HomeBackground />
        <HomePageContent />
      </div>
    </main>
  );
}
