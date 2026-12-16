export type FaqInlineToken =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "link"; href: string; label: string };

export type FaqAnswerBlock =
  | { type: "paragraph"; lines: Array<Array<FaqInlineToken>> }
  | { type: "list"; items: Array<Array<FaqInlineToken>> };

const INLINE_PATTERN =
  /(\*\*[^*\n]+\*\*|https?:\/\/[^\s<>()\u0E00-\u0E7F]+[^\s<>().,;!?\u0E00-\u0E7F])/g;
const BULLET_LINE_RE = /^\s*(?:[-*•])\s+(.+)$/;

/**
 * Only allows http(s) links; rejects javascript:, data:, vbscript:, etc.
 */
export function isSafeFaqUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function tokenizeFaqInline(line: string): Array<FaqInlineToken> {
  const tokens: Array<FaqInlineToken> = [];
  let lastIndex = 0;

  for (const match of line.matchAll(INLINE_PATTERN)) {
    const index = match.index ?? 0;
    const raw = match[0];

    if (index > lastIndex) {
      tokens.push({ type: "text", value: line.slice(lastIndex, index) });
    }

    if (raw.startsWith("**") && raw.endsWith("**") && raw.length > 4) {
      tokens.push({ type: "bold", value: raw.slice(2, -2) });
    } else if (isSafeFaqUrl(raw)) {
      tokens.push({ type: "link", href: raw, label: raw });
    } else {
      tokens.push({ type: "text", value: raw });
    }

    lastIndex = index + raw.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: "text", value: line.slice(lastIndex) });
  }

  return tokens.length > 0 ? tokens : [{ type: "text", value: "" }];
}

/**
 * Safely parses FAQ answer text into structured paragraphs and bullet lists
 * with bold and safe http(s) link tokens. Raw HTML tags (such as `<script>`)
 * remain inert text tokens and are never injected as HTML.
 */
export function parseFaqAnswer(raw: string): Array<FaqAnswerBlock> {
  const normalized = raw.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];

  const blocks: Array<FaqAnswerBlock> = [];
  const lines = normalized.split("\n");

  let paragraphLines: Array<Array<FaqInlineToken>> = [];
  let listItems: Array<Array<FaqInlineToken>> = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: "paragraph", lines: paragraphLines });
      paragraphLines = [];
    }
  };

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: "list", items: listItems });
      listItems = [];
    }
  };

  for (const line of lines) {
    if (line.trim().length === 0) {
      flushParagraph();
      flushList();
      continue;
    }

    const bulletMatch = line.match(BULLET_LINE_RE);
    if (bulletMatch) {
      flushParagraph();
      listItems.push(tokenizeFaqInline(bulletMatch[1]));
    } else {
      flushList();
      paragraphLines.push(tokenizeFaqInline(line));
    }
  }

  flushParagraph();
  flushList();

  return blocks;
}
