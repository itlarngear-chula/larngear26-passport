import { notFound } from "next/navigation";
import { DevAdminBadgesClient } from "./DevAdminBadgesClient";

export default function DevAdminBadgesPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <DevAdminBadgesClient />;
}
