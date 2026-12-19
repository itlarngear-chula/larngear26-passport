import Link from "next/link";
import { AUTH_ROUTES } from "@/config/routes";
import { ButtonSparkle, buttonClassName } from "../ui/Button";

export default function LoginButton() {
  return (
    <Link
      href={AUTH_ROUTES.camperLogin}
      className={buttonClassName({
        variant: "ctaNavy",
        size: "lg",
        className: "w-full",
      })}
    >
      <ButtonSparkle variant="ctaNavy" />
      เปิดประตูสู่ลานเกียร์
    </Link>
  );
}
