import { notFound } from "next/navigation";
import { AdminMessagePanelDemo } from "@/components/messages/admin/AdminMessagePanelDemo";

// Dev page to try AdminMessagePanel outside the dashboard; 404 in production.
export default function AdminMessagesPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminMessagePanelDemo />;
}
