import type { NextRequest } from "next/server";
import {
  createAnnouncement,
  listMessages,
  withAdminMessages,
} from "@/lib/messages/admin";

export function GET(request: NextRequest) {
  return withAdminMessages(request, (context) =>
    listMessages(request, context),
  );
}

export function POST(request: NextRequest) {
  return withAdminMessages(request, (context) =>
    createAnnouncement(request, context),
  );
}
