import type { Metadata } from "next";
import { HomeBackground } from "@/components/home/HomeBackground";
import { HomePageContent } from "@/components/home/HomePageContent";

export const metadata: Metadata = {
  title: "Home | LG26 Passport",
};

export default function HomePage() {
  return (
    <main className="bg-background-900 flex flex-1 justify-center">
      <div className="relative isolate flex aspect-[402/2285] min-h-dvh w-full max-w-[402px] flex-col">
        <HomeBackground />
        <HomePageContent />
      </div>
    </main>
  );
}
