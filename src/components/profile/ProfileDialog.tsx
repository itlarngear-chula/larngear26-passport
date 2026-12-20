import Image from "next/image";
import type { FormEvent, ReactNode } from "react";
import { MessageDialog } from "@/components/messages/MessageDialog";
import { Button } from "@/components/ui/Button";

type ProfileDialogProps = {
  title: string;
  /** Shown above the buttons. */
  error: string | null;
  isSaving: boolean;
  /** Turns off saving while something is not ready, e.g. a photo. */
  canSave?: boolean;
  onClose: () => void;
  onSave: () => void;
  children: ReactNode;
};

// Figma "Edit Popup" (UI page, 1076:2239): the frame both popups share.
export function ProfileDialog({
  title,
  error,
  isSaving,
  canSave = true,
  onClose,
  onSave,
  children,
}: ProfileDialogProps) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSave();
  }

  return (
    <MessageDialog
      label={title}
      onClose={onClose}
      isBusy={isSaving}
      hasBackdrop
      className="bg-background-700 max-w-[354px] rounded-2xl border-0 py-0"
    >
      <form
        noValidate
        onSubmit={handleSubmit}
        className="relative isolate flex flex-col gap-6 p-6"
      >
        <Image
          src="/images/profile/popup.webp"
          alt=""
          fill
          sizes="354px"
          className="-z-1 object-cover opacity-20"
        />
        <h2 className="text-th-h2 text-base-white">{title}</h2>
        {children}
        {error && (
          <p role="alert" className="text-button text-plain-pink text-center">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button
            size="md"
            disabled={isSaving}
            onClick={onClose}
            className="flex-1"
          >
            ยกเลิก
          </Button>
          <Button
            type="submit"
            variant="lavender"
            size="md"
            disabled={isSaving || !canSave}
            className="text-neon-navy flex-1 px-3"
          >
            {isSaving ? "กำลังบันทึก…" : "บันทึก"}
          </Button>
        </div>
      </form>
    </MessageDialog>
  );
}
