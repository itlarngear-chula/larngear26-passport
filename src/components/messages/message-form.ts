import {
  MESSAGE_CONTENT_MAX_LENGTH,
  MESSAGE_NAME_MAX_LENGTH,
  type PostMessageRequest,
} from "@/types/message";

/** The fields typed in step 2. The decoration is chosen in step 1. */
export type MessageFormValues = Pick<PostMessageRequest, "name" | "content">;

export type MessageFieldErrors = Partial<
  Record<keyof MessageFormValues, string>
>;

// PostgreSQL cannot store NUL or half of an emoji, so the API rejects them.
const UNSUPPORTED = /[\0\p{Surrogate}]/u;

export function hasUnsupportedCharacter(text: string): boolean {
  return UNSUPPORTED.test(text);
}

/**
 * Checks the form before it is sent. An empty result means it is valid.
 * The inputs also have `maxLength`, but browsers do not all count Thai vowels
 * the same way, so the length is checked here too.
 */
export function validateMessage({
  name,
  content,
}: MessageFormValues): MessageFieldErrors {
  const errors: MessageFieldErrors = {};
  if (!name.trim()) errors.name = "กรุณากรอกชื่อของคุณ";
  else if (name.trim().length > MESSAGE_NAME_MAX_LENGTH)
    errors.name = `ชื่อต้องไม่เกิน ${MESSAGE_NAME_MAX_LENGTH} ตัวอักษร`;
  else if (hasUnsupportedCharacter(name))
    errors.name = "ชื่อมีอักขระที่ใช้ไม่ได้";

  if (!content.trim()) errors.content = "กรุณาพิมพ์ข้อความของคุณ";
  else if (content.trim().length > MESSAGE_CONTENT_MAX_LENGTH)
    errors.content = `ข้อความต้องไม่เกิน ${MESSAGE_CONTENT_MAX_LENGTH} ตัวอักษร`;
  else if (hasUnsupportedCharacter(content))
    errors.content = "ข้อความมีอักขระที่ใช้ไม่ได้";

  return errors;
}

/**
 * Counter and `maxLength` for an input, counted like the API: after trimming.
 * Spaces at either end don't use up the limit, so up to `max` of them are
 * allowed on top. Past that the field stops growing, so it stays bounded.
 */
export function lengthLimit(value: string, max: number) {
  const trimmedLength = value.trim().length;
  const edgeSpaces = Math.min(value.length - trimmedLength, max);
  return { counter: max - trimmedLength, maxLength: max + edgeSpaces };
}
