export const DECORATIONS = [
  "sock",
  "candy",
  "letter",
  "bell",
  "snowman",
  "cookie",
] as const;

export type Decoration = (typeof DECORATIONS)[number];

export const MESSAGE_NAME_MAX_LENGTH = 10;
export const MESSAGE_CONTENT_MAX_LENGTH = 120;

type PostMessageInput = {
  decoration: Decoration;
  name: string;
  content: string;
};
type FieldErrors = Partial<Record<keyof PostMessageInput, string>>;

export function readMessageText(
  value: unknown,
  label: string,
  maxLength: number,
): { value: string } | { error: string } {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed.replace(/[\p{Cf}\s]/gu, ""))
    return { error: label + " is required." };
  if (trimmed.length > maxLength) {
    return { error: label + " must be at most " + maxLength + " characters." };
  }
  // PostgreSQL text cannot represent NUL or unpaired UTF-16 surrogates.
  if (trimmed.includes("\u0000") || !trimmed.isWellFormed()) {
    return { error: label + " contains an unsupported character." };
  }
  return { value: trimmed };
}

export function parsePostMessage(
  input: unknown,
): { ok: true; value: PostMessageInput } | { ok: false; details: FieldErrors } {
  const body =
    typeof input === "object" && input !== null && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  const decoration = DECORATIONS.find((value) => value === body.decoration);
  const name = readMessageText(body.name, "Name", MESSAGE_NAME_MAX_LENGTH);
  const content = readMessageText(
    body.content,
    "Message",
    MESSAGE_CONTENT_MAX_LENGTH,
  );
  if (decoration && "value" in name && "value" in content) {
    return {
      ok: true,
      value: { decoration, name: name.value, content: content.value },
    };
  }

  const details: FieldErrors = {};
  if (!decoration) details.decoration = "Please choose a decoration.";
  if ("error" in name) details.name = name.error;
  if ("error" in content) details.content = content.error;
  return { ok: false, details };
}
