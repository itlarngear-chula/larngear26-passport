"use client";

import { X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { TextArea } from "@/components/ui/TextArea";
import { TextField } from "@/components/ui/TextField";
import { usePostMessage } from "@/hooks/useMessageMutations";
import { toMessageFormErrors, trimMessage } from "@/lib/api/messages";
import { cn } from "@/lib/cn";
import {
  MESSAGE_CONTENT_MAX_LENGTH,
  MESSAGE_NAME_MAX_LENGTH,
  type Decoration,
  type PostMessageRequest,
} from "@/types/message";
import { DecorationCard, DecorationPicker } from "./DecorationPicker";
import { MessageDialog } from "./MessageDialog";
import {
  validateMessage,
  type MessageFieldErrors,
  type MessageFormValues,
} from "./message-form";

const STEP_NAMES = ["เลือกของตกแต่ง", "พิมพ์ข้อความ"];

// Figma cream button with a navy line (UI page, 707:3423).
const CREAM_BUTTON_STYLE =
  "bg-plain-cream text-neon-navy border-neon-navy border";

export type MessageComposerProps = {
  /** Called when the camper closes the composer, and after a successful post. */
  onClose: () => void;
};

/**
 * Decorate the tree: choose a decoration, write the message, confirm, send.
 *
 * Show it while the camper wants to write, and remove it only on `onClose`.
 * Do not hide it when `hasPostedToday` turns true: that happens as soon as
 * sending starts, and a failed post still needs the form.
 */
export function MessageComposer({ onClose }: MessageComposerProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [decoration, setDecoration] = useState<Decoration | null>(null);
  const [values, setValues] = useState<MessageFormValues>({
    name: "",
    content: "",
  });
  const [fieldErrors, setFieldErrors] = useState<MessageFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const { mutate, isPending } = usePostMessage();
  // isPending updates a moment later, so very fast taps would send twice.
  const isSendingRef = useRef(false);

  function handleChange(field: keyof MessageFormValues, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleSubmit() {
    setFormError(null);
    const errors = validateMessage(values);
    setFieldErrors(errors);
    if (errors.name) return nameRef.current?.focus();
    if (errors.content) return contentRef.current?.focus();
    setIsConfirming(true);
  }

  function handleConfirm(message: PostMessageRequest) {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    mutate(message, {
      onSuccess: onClose,
      onError: (error) => {
        isSendingRef.current = false;
        const errors = toMessageFormErrors(error);
        setFieldErrors(errors.fieldErrors);
        setFormError(errors.formError ?? errors.fieldErrors.decoration ?? null);
        setIsConfirming(false);
      },
    });
  }

  return (
    <>
      <MessageDialog
        label={STEP_NAMES[step - 1]}
        onClose={onClose}
        className="min-h-[min(548px,100%)]"
      >
        <IconButton
          label="ปิด"
          icon={<X />}
          onClick={onClose}
          className="absolute top-1 right-1 z-1"
        />
        <StepIndicator step={step} />

        {step === 1 ? (
          <>
            <div className="mt-[17px]">
              <DecorationPicker value={decoration} onChange={setDecoration} />
            </div>
            <Button
              disabled={decoration === null}
              onClick={() => setStep(2)}
              className="mx-auto mt-[21px] w-[145px]"
            >
              ตกลง
            </Button>
          </>
        ) : (
          <div className="flex grow flex-col px-[27px] pt-3">
            <div className="flex flex-col gap-4">
              <TextField
                ref={nameRef}
                label="ชื่อของคุณ"
                placeholder="กรอกชื่อของคุณ"
                hint="* โปรดระบุชื่อของคุณ เช่น ชื่อจริง (ไม่ระบุนามสกุล), ชื่อเล่น หรือนามแฝง"
                name="name"
                autoComplete="off"
                maxLength={MESSAGE_NAME_MAX_LENGTH}
                counter={MESSAGE_NAME_MAX_LENGTH - values.name.length}
                value={values.name}
                onChange={(e) => handleChange("name", e.target.value)}
                error={fieldErrors.name}
              />
              <TextArea
                ref={contentRef}
                label="ข้อความของคุณ"
                hint="* กรุณาพิมพ์ข้อความด้วยภาษาสุภาพ"
                name="content"
                maxLength={MESSAGE_CONTENT_MAX_LENGTH}
                counter={MESSAGE_CONTENT_MAX_LENGTH - values.content.length}
                value={values.content}
                onChange={(e) => handleChange("content", e.target.value)}
                error={fieldErrors.content}
              />
            </div>

            <div className="mt-auto pt-4">
              {formError && (
                <p
                  role="alert"
                  className="text-button text-status-error mb-3 text-center whitespace-pre-line"
                >
                  {formError}
                </p>
              )}
              <div className="flex justify-between gap-3">
                <Button
                  onClick={() => setStep(1)}
                  className={cn(CREAM_BUTTON_STYLE, "w-[145px] px-3")}
                >
                  ย้อนกลับ
                </Button>
                <Button onClick={handleSubmit} className="w-[145px] px-3">
                  ตกแต่งเลย!
                </Button>
              </div>
            </div>
          </div>
        )}
      </MessageDialog>

      {isConfirming && decoration && (
        <ConfirmDialog
          message={trimMessage({ decoration, ...values })}
          isSending={isPending}
          onCancel={() => setIsConfirming(false)}
          onConfirm={handleConfirm}
        />
      )}
    </>
  );
}

// Figma step bar (UI page, 707:3353).
function StepIndicator({ step }: { step: 1 | 2 }) {
  return (
    <ol className="relative mx-auto flex w-[209px] shrink-0 justify-center gap-[59px]">
      <li
        aria-hidden
        className="bg-plain-sky absolute inset-x-0 top-0 flex h-[51px] items-center justify-center rounded-full"
      >
        <span className="bg-plain-cream h-[3px] w-[59px]" />
      </li>
      {STEP_NAMES.map((name, index) => {
        const isReached = index < step;
        return (
          <li
            key={name}
            aria-current={index + 1 === step ? "step" : undefined}
            className="relative flex w-[42px] flex-col items-center pt-[4.5px]"
          >
            <span
              className={cn(
                "border-plain-cream text-button-lg text-plain-cream flex size-[42px] items-center justify-center rounded-full border-3",
                isReached ? "bg-plain-pink" : "bg-plain-pink-light",
              )}
            >
              {index + 1}
            </span>
            {/* Figma: 10px, smaller than any text style. */}
            <span
              className={cn(
                "text-caption text-background-900 mt-[4.5px] text-[0.625rem] font-semibold whitespace-nowrap",
                !isReached && "text-background-900/60",
              )}
            >
              {name}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

type ConfirmDialogProps = {
  message: PostMessageRequest;
  isSending: boolean;
  onCancel: () => void;
  onConfirm: (message: PostMessageRequest) => void;
};

// Not in Figma yet: Linear asks for a confirm step, and a post is final.
function ConfirmDialog({
  message,
  isSending,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <MessageDialog
      label="ยืนยันการตกแต่ง?"
      onClose={onCancel}
      isBusy={isSending}
      hasBackdrop
    >
      <div className="flex flex-col items-center px-[27px] pt-2 text-center">
        <DecorationCard decoration={message.decoration} />
        <h2 className="text-th-h2 text-background-900 mt-4">
          ยืนยันการตกแต่ง?
        </h2>
        <p className="text-body text-background-900/75 mt-1">
          ส่งแล้วจะแก้ไขหรือลบเองไม่ได้
          <br />
          และตกแต่งได้วันละ 1 ครั้ง
        </p>
        {/* Scrolls, because a message can have many line breaks. */}
        <div className="bg-plain-sky/30 text-background-900 mt-4 max-h-36 w-full overflow-y-auto rounded-lg px-4 py-3 text-left wrap-anywhere">
          <p className="text-button font-semibold">{message.name}</p>
          <p className="text-body whitespace-pre-line">{message.content}</p>
        </div>
        <div className="mt-5 flex w-full justify-between gap-3">
          <Button
            disabled={isSending}
            onClick={onCancel}
            className={cn(CREAM_BUTTON_STYLE, "w-[145px] px-3")}
          >
            กลับไปแก้ไข
          </Button>
          <Button
            disabled={isSending}
            onClick={(event) => {
              // Second tap of a double tap on "ตกแต่งเลย!", which can be under
              // this button: do not skip the confirm step.
              if (event.detail > 1) return;
              onConfirm(message);
            }}
            className="w-[145px] px-3"
          >
            {isSending ? "กำลังตกแต่ง…" : "ยืนยัน"}
          </Button>
        </div>
      </div>
    </MessageDialog>
  );
}
