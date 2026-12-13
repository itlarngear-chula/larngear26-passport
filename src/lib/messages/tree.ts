import type { Decoration } from "@/config/message-rules";
import type { authDatabase } from "@/lib/auth/session";

type Database = ReturnType<typeof authDatabase>;
type TreeRow = {
  id: string;
  decoration: Decoration;
  display_name: string;
  content: string;
};
type MessageInput = {
  decoration: Decoration;
  name: string;
  content: string;
};

function toTreeMessage(row: TreeRow, isOwn: boolean) {
  return {
    id: row.id,
    decoration: row.decoration,
    name: row.display_name,
    content: row.content,
    isOwn,
  };
}

export async function getTree(database: Database, camperId: string) {
  const { data, error } = await database.rpc("get_christmas_tree", {
    p_camper_id: camperId,
  });
  if (error || !Array.isArray(data)) throw new Error("Could not read the tree");
  return data.map((row: TreeRow & { is_own: boolean }) =>
    toTreeMessage(row, row.is_own),
  );
}

export async function hasTreePostToday(database: Database, camperId: string) {
  const { data, error } = await database.rpc("has_christmas_tree_post_today", {
    p_camper_id: camperId,
  });
  if (error || typeof data !== "boolean")
    throw new Error("Could not check the daily allowance");
  return data;
}

export async function createTreePost(
  database: Database,
  camperId: string,
  input: MessageInput,
) {
  const { data, error } = await database
    .from("messages")
    .insert({
      kind: "message",
      author_camper_id: camperId,
      decoration: input.decoration,
      display_name: input.name,
      content: input.content,
    })
    .select("id,decoration,display_name,content")
    .single();

  if (
    error?.code === "23505" &&
    error.message.includes('"uq_messages_tree_camper_day"')
  )
    return null;
  if (error || !data) throw new Error("Could not create a decoration");
  return toTreeMessage(data as TreeRow, true);
}
