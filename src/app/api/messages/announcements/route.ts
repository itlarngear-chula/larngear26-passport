import { type NextRequest, NextResponse } from "next/server";
import { AUTH_NO_STORE, authError, requireCamper } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  try {
    const houseId = auth.user.houseId;
    const rows = authDatabase()
      .from("messages")
      .select("id,content,created_at,edited_at,house_id")
      .eq("kind", "announcement")
      .is("deleted_at", null);

    // The house comes from the authenticated database-backed session.
    const scoped = houseId
      ? rows.or(`house_id.is.null,house_id.eq.${houseId}`)
      : rows.is("house_id", null);
    const { data, error } = await scoped
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(50);
    if (error || !data) throw new Error("Could not read announcements");

    return NextResponse.json(
      {
        announcements: data.map((row) => ({
          id: row.id,
          content: row.content,
          createdAt: row.created_at,
          editedAt: row.edited_at,
          isBroadcast: row.house_id === null,
        })),
      },
      { headers: AUTH_NO_STORE },
    );
  } catch {
    console.error("Camper announcements read failed");
    return authError("INTERNAL_ERROR", 500).response;
  }
}
