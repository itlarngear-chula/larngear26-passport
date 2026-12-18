import Link from "next/link";
import { AUTH_ROUTES } from "@/config/routes";
import { buttonClassName } from "../ui/Button";

export default function LoginButton() {
  return (
    <Link
      href={AUTH_ROUTES.camperLogin}
      className={buttonClassName({ className: "w-full" })}
    >
      เปิดประตูสู่ลานเกียร์
    </Link>
  );
}
