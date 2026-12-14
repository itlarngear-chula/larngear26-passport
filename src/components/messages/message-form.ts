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

  if (!content.trim()) errors.content = "กรุณาพิมพ์ข้อความของคุณ";
  else if (content.trim().length > MESSAGE_CONTENT_MAX_LENGTH)
    errors.content = `ข้อความต้องไม่เกิน ${MESSAGE_CONTENT_MAX_LENGTH} ตัวอักษร`;

  return errors;
}
