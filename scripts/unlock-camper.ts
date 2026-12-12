import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Clear only the specified case-sensitive LG ID's daily bucket. */
export async function unlockCamper(
  database: SupabaseClient,
  identifier: string,
) {
  const lgId = identifier.trim();
  if (!/^[A-Za-z0-9_-]{2,32}$/.test(lgId)) throw new Error("Invalid LG ID");
  const { data, error: lookupError } = await database
    .from("campers")
    .select("id")
    .eq("lg_id", lgId)
    .maybeSingle();
  if (lookupError) throw new Error("Camper lookup failed");
  if (!data) throw new Error("Unknown LG ID");
  const key = createHash("sha256").update(`lg-day:${lgId}`).digest("hex");
  const { error } = await database
    .from("camper_login_limits")
    .delete()
    .eq("key", key);
  if (error) throw new Error("Could not clear daily login limit");
}

async function main() {
  const [identifier, extra] = process.argv.slice(2);
  if (!identifier || extra)
    throw new Error(
      "Usage: node --env-file=.env.local scripts/unlock-camper.ts <LG-ID>",
    );
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error(
      "Set server-only SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY",
    );
  await unlockCamper(
    createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    identifier,
  );
  console.log(
    "Daily login limit cleared. Short-window and IP limits remain in effect.",
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Unlock failed");
    process.exitCode = 1;
  });
}
