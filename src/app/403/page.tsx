import type { Metadata } from "next";
import { ForbiddenView } from "@/components/auth/ForbiddenView";

export const metadata: Metadata = {
  title: "ไม่มีสิทธิ์เข้าถึง | LG26 Passport",
};

export default function ForbiddenPage() {
  return <ForbiddenView />;
}
