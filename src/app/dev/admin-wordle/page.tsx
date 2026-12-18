import { notFound } from "next/navigation";
import { DevAdminWordleClient } from "./DevAdminWordleClient";

export default function DevAdminWordlePage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <DevAdminWordleClient />;
}
