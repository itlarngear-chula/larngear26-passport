import { notFound } from "next/navigation";
import { DevAdminUiClient } from "./DevAdminUiClient";

export default function DevAdminUiPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <DevAdminUiClient />;
}
