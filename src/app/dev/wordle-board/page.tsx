import { notFound } from "next/navigation";
import { DevWordleBoardClient } from "./DevWordleBoardClient";

export default function DevWordleBoardPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <DevWordleBoardClient />;
}
