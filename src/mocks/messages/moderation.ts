import type { TreeMessage } from "@/types/message";

/**
 * Edits and deletions made through the admin mock. The camper tree mock reads
 * them too, so in mock mode a deleted decoration leaves the camper's tree on
 * the next refresh, like the real API.
 */
export const mockModeration = {
  deletedIds: new Set<string>(),
  /** id -> new content */
  editedContents: new Map<string, string>(),
};

/** The tree as campers see it after admin moderation. */
export function applyModeration(
  messages: Array<TreeMessage>,
): Array<TreeMessage> {
  return messages
    .filter((m) => !mockModeration.deletedIds.has(m.id))
    .map((m) => {
      const content = mockModeration.editedContents.get(m.id);
      return content === undefined ? m : { ...m, content };
    });
}
