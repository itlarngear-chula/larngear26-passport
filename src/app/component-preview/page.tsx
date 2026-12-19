"use client";

import { ChevronLeft, Star } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { InlineError, InlineErrorRow } from "@/components/errors/InlineError";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { TextField } from "@/components/ui/TextField";
import { HOUSE_THEME_KEYS } from "@/config/house-themes";
import { useHouseTheme } from "@/hooks/useHouseTheme";

// Dev page to check UI components against Figma; not linked from the app.
export default function ComponentPreview() {
  const [username, setUsername] = useState("LG-Z0000");
  const [password, setPassword] = useState("");
  const { theme, houseThemeKey, previewHouse, previewKey } = useHouseTheme();
  const failing = useMutation({
    mutationFn: () => Promise.reject(new Error("demo")),
    meta: { errorMessage: "เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง" },
  });

  return (
    <main className="bg-base-white mx-auto flex w-full max-w-[402px] flex-col gap-8 px-6 py-8">
      <h1 className="text-th-h1 text-background-900">Component preview</h1>

      <section className="flex flex-col gap-4">
        <h2 className="text-th-h2 text-background-900">Button</h2>
        <Button className="w-full" leftIcon={<Star />} rightIcon={<Star />}>
          ข้อความ
        </Button>
        <Button className="w-full" size="md" leftIcon={<Star />}>
          ข้อความ
        </Button>
        <Button className="w-full" size="sm" rightIcon={<Star />}>
          ข้อความ
        </Button>
        <Button className="w-full" variant="lavender">
          ข้อความ
        </Button>
        <Button className="w-full" variant="ctaNavy">
          เข้าสู่ระบบ
        </Button>
        <Button className="w-full" variant="ctaCream">
          เข้าสู่ระบบ
        </Button>
        <Button className="w-full" disabled>
          disabled
        </Button>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-th-h2 text-background-900">IconButton</h2>
        <IconButton label="ย้อนกลับ" icon={<ChevronLeft />} />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-th-h2 text-background-900">TextField</h2>
        <TextField label="หัวข้อ" placeholder="ข้อความ" hint="คำอธิบาย" />
        <TextField
          label="ชื่อผู้ใช้"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          onClear={() => setUsername("")}
          hint="อยู่ในเมลตอนสมัคร เช่น LG-000"
        />
        <TextField
          label="รหัสผ่าน"
          type="password"
          placeholder="วัน/เดือน/ปีเกิด"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="วัน/เดือน/ปีเกิด ค.ศ. เช่น 22122026"
        />
        <TextField
          label="ชื่อผู้ใช้"
          defaultValue="LG-9999"
          error="ไม่พบชื่อผู้ใช้"
        />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-th-h2 text-background-900">House theme</h2>
        <p className="text-body text-base-muted">
          Active: {theme.key} (camper&apos;s house: {houseThemeKey ?? "none"})
        </p>
        <div className="bg-house-primary text-house-on-primary text-button rounded-lg px-4 py-3">
          house-primary / house-on-primary
        </div>
        <div className="bg-house-soft text-house-on-soft text-button rounded-lg px-4 py-3">
          house-soft / house-on-soft
        </div>
        {previewHouse ? (
          <div className="flex flex-wrap gap-2">
            {HOUSE_THEME_KEYS.map((key) => (
              <Button
                key={key}
                size="sm"
                variant={previewKey === key ? "lavender" : "navy"}
                onClick={() => previewHouse(key)}
              >
                {key}
              </Button>
            ))}
            <Button size="sm" onClick={() => previewHouse(null)}>
              reset
            </Button>
          </div>
        ) : (
          <p className="text-body-sm text-base-muted">
            Switching needs mock mode (NEXT_PUBLIC_AUTH_MOCK).
          </p>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-th-h2 text-background-900">Toast</h2>
        <Button size="sm" onClick={() => toast.success("บันทึกแล้ว")}>
          toast.success
        </Button>
        <Button size="sm" onClick={() => toast.error("มีบางอย่างผิดพลาด")}>
          toast.error
        </Button>
        <Button size="sm" onClick={() => failing.mutate()}>
          mutation meta.errorMessage
        </Button>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-th-h2 text-background-900">InlineError</h2>
        <div className="bg-background-900 rounded-3xl bg-[url(/images/badges/bg-cosmos.png)] bg-cover p-6">
          <InlineError
            tone="dark"
            title="โหลดต้นคริสต์มาสไม่สำเร็จ"
            description="ข้อมูลยังมาไม่ถึง ลองโหลดใหม่อีกครั้งนะ"
            onRetry={() => toast("retry")}
          />
        </div>
        <InlineError
          tone="light"
          title="ดึงรายชื่อสมาชิกบ้านไม่ได้"
          description="ลองใหม่อีกครั้ง ถ้ายังไม่ได้ให้แจ้งพี่สตาฟ"
          onRetry={() => toast("retry")}
        />
        <InlineErrorRow
          message="ส่งข้อความไม่สำเร็จ"
          onRetry={() => toast("retry")}
        />
      </section>
    </main>
  );
}
