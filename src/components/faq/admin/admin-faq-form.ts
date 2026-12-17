import { FAQ_RULES } from "@/config/faq-rules";
import {
  FAQ_ERROR_MESSAGES,
  FaqApiError,
  getFaqErrorMessage,
  type AdminFaqItem,
  type AdminUpdateFaqRequest,
} from "@/types/faq";

/** Feedback for the host page, e.g. to show in its own toast. */
export type AdminFaqNotice = { type: "success" | "error"; message: string };
export type AdminFaqNotify = (notice: AdminFaqNotice) => void;

export type FaqDraft = {
  categoryId: string;
  question: string;
  answer: string;
  isPublished: boolean;
};
export type FieldErrors<T extends string> = Partial<Record<T, string>>;
export type FaqField = "categoryId" | "question" | "answer";

const BLANK = /^[\s​﻿]*$/u;

/** The text as the API stores it, so lengths and the preview match. */
export function normalizeText(text: string): string {
  return text.replace(/\r\n?/g, "\n").trim();
}

function textError(text: string, label: string, max: number) {
  const value = normalizeText(text);
  if (BLANK.test(value)) return `กรุณากรอก${label}`;
  if (value.length > max) return `${label}ต้องไม่เกิน ${max} ตัวอักษร`;
  if (value.includes("\0")) return `${label}มีอักขระที่ใช้ไม่ได้`;
  return undefined;
}

export function validateCategoryName(name: string): string | undefined {
  return textError(name, "ชื่อหมวดหมู่", FAQ_RULES.categoryNameMax);
}

export function validateFaq(draft: FaqDraft): FieldErrors<FaqField> {
  const errors: FieldErrors<FaqField> = {
    categoryId: draft.categoryId ? undefined : "กรุณาเลือกหมวดหมู่",
    question: textError(draft.question, "คำถาม", FAQ_RULES.questionMax),
    answer: textError(draft.answer, "คำตอบ", FAQ_RULES.answerMax),
  };
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message),
  );
}

/** Only the fields that changed, so an edit never undoes someone else's. */
export function changedFields(
  faq: AdminFaqItem,
  draft: FaqDraft,
): AdminUpdateFaqRequest {
  const question = normalizeText(draft.question);
  const answer = normalizeText(draft.answer);
  return {
    ...(draft.categoryId !== faq.categoryId && {
      categoryId: draft.categoryId,
    }),
    ...(question !== faq.question && { question }),
    ...(answer !== faq.answer && { answer }),
    ...(draft.isPublished !== faq.isPublished && {
      isPublished: draft.isPublished,
    }),
  };
}

/** Moves one entry up (-1) or down (+1); unchanged at either end. */
export function moveItem<T>(
  items: ReadonlyArray<T>,
  index: number,
  step: -1 | 1,
): Array<T> {
  const next = [...items];
  const target = index + step;
  if (!(index in next) || !(target in next)) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

// The API's field messages are in English and the form has already checked
// blanks and lengths, so these name what is left to go wrong.
const SERVER_FIELD_MESSAGES: Readonly<Record<string, string>> = {
  name: "ชื่อนี้ใช้ไม่ได้ อาจซ้ำกับหมวดหมู่ที่มีอยู่แล้ว",
  categoryId: "หมวดหมู่นี้ใช้ไม่ได้แล้ว กรุณาเลือกหมวดหมู่อื่น",
  question: "คำถามนี้ใช้ไม่ได้ กรุณาตรวจสอบอีกครั้ง",
  answer: "คำตอบนี้ใช้ไม่ได้ กรุณาตรวจสอบอีกครั้ง",
  ids: "รายการมีการเปลี่ยนแปลงระหว่างจัดลำดับ กรุณาปิดแล้วเปิดใหม่อีกครั้ง",
};

/** Field messages from a `VALIDATION_ERROR`; empty for any other error. */
export function serverFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof FaqApiError) || error.code !== "VALIDATION_ERROR")
    return {};
  return Object.fromEntries(
    Object.keys(error.details ?? {}).map((field) => [
      field,
      SERVER_FIELD_MESSAGES[field] ?? FAQ_ERROR_MESSAGES.VALIDATION_ERROR,
    ]),
  );
}

export function adminErrorMessage(error: unknown): string {
  const fields = Object.values(serverFieldErrors(error));
  if (fields.length > 0) return fields.join(" ");
  // The shared text talks about loading; this one also fits saving.
  if (error instanceof FaqApiError && error.code === "INTERNAL_ERROR")
    return "ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง";
  return getFaqErrorMessage(error);
}
