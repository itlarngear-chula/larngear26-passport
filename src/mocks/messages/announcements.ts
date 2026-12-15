import { ApiError } from "@/lib/api/request";
import type { Announcement, AnnouncementsResponse } from "@/types/announcement";
import type { MockScenario } from "./fixtures";
import { activeScenario } from "./mock";

const ANNOUNCEMENTS: Array<Announcement> = [
  {
    id: "mock-announcement-2",
    content:
      "คืนนี้รวมตัวที่ลานเกียร์เวลา 19:00 น.\nอย่าลืมใส่ป้ายชื่อมาด้วยนะ",
    createdAt: "2026-12-15T09:30:00.000Z",
    editedAt: "2026-12-15T10:00:00.000Z",
    isBroadcast: true,
  },
  {
    id: "mock-announcement-1",
    content: "บ้านเรานัดถ่ายรูปรวมหลังมื้อเที่ยง",
    createdAt: "2026-12-14T03:00:00.000Z",
    editedAt: null,
    isBroadcast: false,
  },
];

/** In-browser stand-in for /api/messages/announcements. */
export function createAnnouncementsMock(
  scenario: MockScenario,
  latencyMs = 300,
) {
  return {
    async getAnnouncements(): Promise<AnnouncementsResponse> {
      await new Promise((resolve) => setTimeout(resolve, latencyMs));
      if (scenario === "error") throw new ApiError("INTERNAL_ERROR", 500);
      if (scenario === "empty") return { announcements: [] };
      if (scenario === "max-length")
        return {
          announcements: ANNOUNCEMENTS.map((announcement) => ({
            ...announcement,
            content: "ก".repeat(500),
          })),
        };
      return { announcements: ANNOUNCEMENTS };
    },
  };
}

/** Follows the tree mock's scenario (NEXT_PUBLIC_MESSAGES_MOCK). */
export const announcementsMock =
  activeScenario === null ? null : createAnnouncementsMock(activeScenario);
