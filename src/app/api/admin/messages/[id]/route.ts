import type { NextRequest } from "next/server";
import {
  deleteMessage,
  editMessage,
  withAdminMessages,
} from "@/lib/messages/admin";

type RouteParams = { params: Promise<{ id: string }> };
export function PATCH(request: NextRequest, { params }: RouteParams) {
  return withAdminMessages(request, async (context) =>
    editMessage(request, (await params).id, context),
  );
}

export function DELETE(request: NextRequest, { params }: RouteParams) {
  return withAdminMessages(request, async (context) =>
    deleteMessage((await params).id, context),
  );
}
