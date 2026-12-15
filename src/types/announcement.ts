/**
 * Wire types for GET /api/messages/announcements: what Admins post to the
 * camper's house or to the whole camp. Mirrors "Camper announcements" in
 * docs/api/messages.md (BE PR #28).
 */
export type Announcement = {
  id: string;
  content: string;
  /** ISO 8601. */
  createdAt: string;
  /** null when never edited. */
  editedAt: string | null;
  /** True when sent to every house, false when only to the camper's own. */
  isBroadcast: boolean;
};

/** Newest first, 50 at most. With no house: camp-wide ones only. */
export type AnnouncementsResponse = { announcements: Array<Announcement> };
