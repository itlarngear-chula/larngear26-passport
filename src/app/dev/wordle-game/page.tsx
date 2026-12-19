import { notFound } from "next/navigation";
import { DevWordleGameClient } from "./DevWordleGameClient";

export default function DevWordleGamePage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <DevWordleGameClient />;
}
