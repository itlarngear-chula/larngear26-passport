/** Draft IT-137 defaults pending confirmation of D1, D3 and D4. */
export const proposedMessageRules = {
  maxContentCharacters: 500,
  editDeleteWindowSeconds: 15 * 60,
  postsPerWindow: 5,
  postWindowSeconds: 60,
  adminDisplayName: "Larngear Staff",
} as const;

/** Count Unicode code points, consistent with PostgreSQL char_length in UTF-8. */
export function countMessageCharacters(content: string): number {
  return Array.from(content).length;
}

/** Normalize plain text for storage. Render the result as text, never as HTML. */
export function validateMessageContent(value: unknown, maxCharacters: number) {
  if (typeof value !== "string")
    return { ok: false, reason: "invalid_type" } as const;

  const content = value.trim();
  if (!content || /^[\s\p{Cf}]*$/u.test(content)) {
    return { ok: false, reason: "empty" } as const;
  }
  if (content.includes("\u0000")) {
    return { ok: false, reason: "invalid_character" } as const;
  }
  if (countMessageCharacters(content) > maxCharacters) {
    return { ok: false, reason: "too_long" } as const;
  }
  return { ok: true, content } as const;
}
