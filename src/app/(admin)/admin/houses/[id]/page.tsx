import { AdminHouseDetailClient } from "@/components/admin/houses/AdminHouseDetailClient";

interface AdminHouseDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminHouseDetailPage({
  params,
}: AdminHouseDetailPageProps) {
  const { id } = await params;
  return <AdminHouseDetailClient houseId={id} />;
}
