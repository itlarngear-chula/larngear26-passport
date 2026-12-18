import { BadgeScanExperience } from "@/components/badges/BadgeScanExperience";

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

  return <BadgeScanExperience initialQrToken={rawToken?.trim() || undefined} />;
}
