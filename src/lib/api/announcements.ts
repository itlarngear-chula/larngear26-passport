import { announcementsMock } from "@/mocks/messages/announcements";
import type { AnnouncementsResponse } from "@/types/announcement";
import { apiRequest } from "./request";

const realAnnouncementsApi = {
  /** GET /api/messages/announcements. The server picks the camper's house. */
  getAnnouncements(): Promise<AnnouncementsResponse> {
    return apiRequest<AnnouncementsResponse>("/api/messages/announcements");
  },
};

/** Typed client for camper announcements. Uses the mock when the flag is set. */
export const announcementsApi: typeof realAnnouncementsApi =
  announcementsMock ?? realAnnouncementsApi;
