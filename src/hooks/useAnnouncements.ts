"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { announcementsApi } from "@/lib/api/announcements";
import { shouldRetry, type ApiError } from "@/lib/api/request";
import type { Announcement, AnnouncementsResponse } from "@/types/announcement";

/**
 * Admin announcements for the signed-in camper, newest first. The key has the
 * camper id for the same reason as useTreeQueryKey().
 */
export function useAnnouncements() {
  const { user } = useAuth();
  const camperId = user?.role === "camper" ? user.id : null;

  return useQuery<AnnouncementsResponse, ApiError, Array<Announcement>>({
    queryKey: ["messages", "announcements", camperId],
    queryFn: () => announcementsApi.getAnnouncements(),
    select: (data) => data.announcements,
    enabled: camperId !== null,
    retry: shouldRetry,
    // Offline, fail like the tree does: Refresh loads both.
    networkMode: "always",
  });
}
