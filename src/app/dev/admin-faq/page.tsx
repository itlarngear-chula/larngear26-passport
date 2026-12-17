"use client";

import { notFound } from "next/navigation";
import { useState } from "react";
import { AdminFaqPanel } from "@/components/faq/admin/AdminFaqPanel";
import type { AdminFaqNotice } from "@/components/faq/admin/admin-faq-form";
import { FaqAccordion } from "@/components/faq/FaqAccordion";
import { useFaqs } from "@/hooks/useFaq";
import { getFaqErrorMessage } from "@/types/faq";

/**
 * Dev-only demo of the admin FAQ panel (IT-06-FE-04), with no dashboard code.
 * Run with NEXT_PUBLIC_FAQ_MOCK=normal, or sign in as an admin to use the API.
 */
export default function AdminFaqDevDemoPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const [notices, setNotices] = useState<ReadonlyArray<AdminFaqNotice>>([]);
  const camper = useFaqs();

  return (
    <main className="bg-plain-sky min-h-dvh px-3 py-6 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <AdminFaqPanel
          onNotify={(notice) =>
            setNotices((current) => [notice, ...current].slice(0, 5))
          }
        />

        <section className="bg-base-white text-background-900 rounded-3xl p-5">
          <h2 className="text-th-h3">onNotify (ล่าสุดอยู่บน)</h2>
          <ol data-testid="notices" className="text-body-sm mt-2">
            {notices.map((notice, index) => (
              <li key={notices.length - index}>
                {notice.type}: {notice.message}
              </li>
            ))}
          </ol>
        </section>

        <section
          data-testid="camper-view"
          className="from-background-500 to-background-800 rounded-3xl bg-gradient-to-b p-5"
        >
          <h2 className="text-th-h3 text-plain-cream">หน้าน้องค่าย</h2>
          {camper.data?.categories.map((category) => (
            <div key={category.id} className="mt-5">
              <h3 className="text-button text-plain-pink-light">
                {category.name}
              </h3>
              <FaqAccordion items={category.faqs} />
            </div>
          ))}
          {Boolean(camper.error) && (
            <p className="text-body text-plain-cream">
              {getFaqErrorMessage(camper.error)}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
