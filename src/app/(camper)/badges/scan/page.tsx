import type { Metadata } from "next";
import { BadgeScanExperience } from "@/components/badges/BadgeScanExperience";

export const metadata: Metadata = {
  title: "สแกนรับเหรียญตรา | LG26 Passport",
};

interface CamperBadgeScanPageProps {
  searchParams: Promise<{ token?: string | Array<string> }>;
}

export default async function CamperBadgeScanPage({
  searchParams,
}: CamperBadgeScanPageProps) {
  const resolved = await searchParams;
  const rawToken = Array.isArray(resolved.token)
    ? resolved.token[0]
    : resolved.token;

  return (
    <BadgeScanExperience
      backHref="/profile?tab=badges"
      initialQrToken={rawToken?.trim() || undefined}
    />
  );
}
