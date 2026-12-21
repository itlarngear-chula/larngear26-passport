"use client";

import { FaqAccordion } from "@/components/faq/FaqAccordion";
import { useFaqs } from "@/hooks/useFaq";
import { getFaqErrorMessage } from "@/types/faq";

export function HomeFaqSection() {
  const { data, error, isLoading, refetch } = useFaqs();
  const items = data?.categories.flatMap((category) => category.faqs) ?? [];
  const errorMessage = !data && error ? getFaqErrorMessage(error) : null;

  return (
    <section aria-labelledby="home-faq-title" className="w-full px-8">
      <h2
        id="home-faq-title"
        className="text-en-display text-plain-cream mb-22 text-center"
      >
        FAQs
      </h2>
      <FaqAccordion
        key={items[0]?.id ?? "home-faq-empty"}
        items={items}
        defaultOpenIds={items[0] ? [items[0].id] : []}
        isLoading={!data && isLoading}
        error={errorMessage}
        onRetry={() => void refetch()}
      />
    </section>
  );
}
