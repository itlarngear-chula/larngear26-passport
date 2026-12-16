import { FaqAccordion } from "../FaqAccordion";

/*
 * Screens for every non-ready state of the Camper FAQ page (IT-06-FE-03).
 * The visuals are FaqAccordion's own states (IT-06-FE-02), so a design change
 * there shows up here too.
 */

export function FaqLoadingState() {
  return <FaqAccordion items={[]} isLoading />;
}

export function FaqErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return <FaqAccordion items={[]} error={message} onRetry={onRetry} />;
}

/** No FAQs at all, or none in the selected category. */
export function FaqEmptyState({
  inCategory = false,
}: {
  inCategory?: boolean;
}) {
  return (
    <FaqAccordion
      items={[]}
      emptyVariant={inCategory ? "empty_category" : "empty"}
    />
  );
}

export function FaqNoResultsState({
  query,
  onClear,
}: {
  query: string;
  onClear: () => void;
}) {
  return (
    <FaqAccordion
      items={[]}
      emptyVariant="no_results"
      searchQuery={query}
      onClearSearch={onClear}
    />
  );
}
