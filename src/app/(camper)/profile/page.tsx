import type { Metadata } from "next";
import { ProfileScreen } from "@/components/profile/ProfileScreen";

export const metadata: Metadata = {
  title: "โปรไฟล์ | LG26 Passport",
};

type ProfilePageProps = {
  searchParams: Promise<{ tab?: string | Array<string> }>;
};

/** The camper's own profile (IT-130). `?tab=badges` opens the badge tab. */
export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const { tab } = await searchParams;
  return <ProfileScreen initialTab={tab === "badges" ? "badges" : "main"} />;
}
