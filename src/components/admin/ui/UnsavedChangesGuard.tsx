"use client";

import { useEffect } from "react";
import { ConfirmDialog } from "./ConfirmDialog";

export interface UnsavedChangesGuardProps {
  /** When true, attaches a browser `beforeunload` warning. */
  dirty: boolean;
  /** Number of modified fields to display in the confirmation dialog. */
  dirtyCount?: number;
  /** Controls the in-app leave confirmation modal. */
  open: boolean;
  onStay: () => void;
  onDiscard: () => void;
}

/**
 * Protects Admin edit forms against accidental navigation or tab closure
 * while unsaved changes exist (matches UXUI-01 "ออกโดยไม่บันทึก?").
 */
export function UnsavedChangesGuard({
  dirty,
  dirtyCount,
  open,
  onStay,
  onDiscard,
}: UnsavedChangesGuardProps) {
  useEffect(() => {
    if (!dirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  const description =
    dirtyCount && dirtyCount > 0
      ? `ที่แก้ไขไว้ ${dirtyCount} ช่องจะหายไป`
      : "การเปลี่ยนแปลงที่ยังไม่บันทึกจะหายไป";

  return (
    <ConfirmDialog
      open={open}
      variant="danger"
      title="ออกโดยไม่บันทึก?"
      description={description}
      cancelLabel="อยู่ต่อ"
      confirmLabel="ออก ไม่บันทึก"
      onClose={onStay}
      onConfirm={onDiscard}
    />
  );
}
