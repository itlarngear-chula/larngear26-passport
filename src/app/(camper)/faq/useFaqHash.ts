"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { buildFaqHash, parseFaqHash, type FaqLocation } from "./faq-view";

/**
 * Safari throws once replaceState runs more than 100 times in 10 seconds, and
 * Next.js calls it again for each of ours. Waiting for a pause keeps a held
 * arrow key on the tabs well under that limit.
 */
const URL_WRITE_DELAY_MS = 300;

const listeners = new Set<() => void>();

/** The newest selection while it waits to be written to the URL. */
let pendingHash: string | null = null;
let writeTimer: number | undefined;

const notifyAll = () => listeners.forEach((notify) => notify());

function discardPending() {
  window.clearTimeout(writeTimer);
  pendingHash = null;
}

function handleNavigation() {
  discardPending();
  notifyAll();
}

/**
 * A Next.js <Link> to /faq from this page uses pushState, which fires no
 * hashchange. Only the Navigation API reports it (Safari 26.2+); where that is
 * missing, the list keeps its selection until the next tap. Not yet in
 * TypeScript's DOM types.
 */
function getNavigation(): EventTarget | undefined {
  return (window as { navigation?: EventTarget }).navigation;
}

function handleEntryChange(event: Event) {
  // Ignore "replace": that is our own URL write.
  if ((event as { navigationType?: string }).navigationType === "push") {
    handleNavigation();
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("hashchange", handleNavigation);
  window.addEventListener("popstate", handleNavigation);
  getNavigation()?.addEventListener("currententrychange", handleEntryChange);
  return () => {
    listeners.delete(notify);
    if (listeners.size > 0) return;
    // Leaving the page: never write our hash onto the next one.
    discardPending();
    window.removeEventListener("hashchange", handleNavigation);
    window.removeEventListener("popstate", handleNavigation);
    getNavigation()?.removeEventListener(
      "currententrychange",
      handleEntryChange,
    );
  };
}

const getHash = () => pendingHash ?? window.location.hash;
const getServerHash = () => "";

function selectHash(hash: string) {
  window.clearTimeout(writeTimer);
  pendingHash = hash;
  writeTimer = window.setTimeout(() => {
    const { pathname, search } = window.location;
    // replaceState: Back leaves the page instead of stepping through tabs.
    window.history.replaceState(null, "", `${pathname}${search}${hash}`);
    pendingHash = null;
  }, URL_WRITE_DELAY_MS);
  notifyAll();
}

/**
 * The URL hash as state: the selected category and the open FAQ. The state
 * changes at once; the URL follows shortly after.
 */
export function useFaqHash() {
  const hash = useSyncExternalStore(subscribe, getHash, getServerHash);
  const location = useMemo(() => parseFaqHash(hash), [hash]);
  const setLocation = useCallback(
    (next: FaqLocation) => selectHash(buildFaqHash(next)),
    [],
  );
  return [location, setLocation] as const;
}
