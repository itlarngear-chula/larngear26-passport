"use client";

import { useContext } from "react";
import {
  NotifyContext,
  type NotifyContextValue,
} from "@/components/providers/NotifyProvider";

const NOOP_NOTIFY: NotifyContextValue = {
  toasts: [],
  notify: () => "",
  success: () => "",
  error: () => "",
  warning: () => "",
  info: () => "",
  dismiss: () => {},
  clear: () => {},
  toNotifyCallback: () => () => {},
};

/**
 * Accesses the Admin toast notification system from `NotifyProvider`.
 * Falls back safely to a no-op controller when rendered in isolation.
 */
export function useNotify(): NotifyContextValue {
  const ctx = useContext(NotifyContext);
  return ctx ?? NOOP_NOTIFY;
}
