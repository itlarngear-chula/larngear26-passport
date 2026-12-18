import { AdminCamperDetailPageClient } from "@/components/admin/campers/AdminCamperDetailPageClient";

interface AdminCamperDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminCamperDetailPage({
  params,
}: AdminCamperDetailPageProps) {
  const { id } = await params;
  return <AdminCamperDetailPageClient camperId={id} />;
}
