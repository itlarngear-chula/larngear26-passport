import type { Metadata } from "next";
import { NotFoundView } from "@/components/errors/NotFoundView";

export const metadata: Metadata = {
  title: "ไม่พบหน้านี้ | LG26 Passport",
};

export default function NotFound() {
  return <NotFoundView />;
}
