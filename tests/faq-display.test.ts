import assert from "node:assert/strict";
import test from "node:test";
import {
  isSafeFaqUrl,
  parseFaqAnswer,
  tokenizeFaqInline,
} from "@/components/faq/faq-answer-parser";

test("isSafeFaqUrl allows http/https and rejects javascript/data schemes", () => {
  assert.equal(isSafeFaqUrl("https://larngear.org"), true);
  assert.equal(isSafeFaqUrl("http://localhost:3000/faq"), true);
  assert.equal(isSafeFaqUrl("javascript:alert(1)"), false);
  assert.equal(isSafeFaqUrl("data:text/html,<script>alert(1)</script>"), false);
  assert.equal(isSafeFaqUrl("not-a-url"), false);
});

test("parseFaqAnswer keeps script/HTML tags as inert text and never linkifies unsafe schemes", () => {
  const raw =
    "ข้อควรระวัง: <script>alert('xss')</script> และ javascript:alert(1)\n\n- ดูรายละเอียดที่ https://larngear.org\n- นำ **บัตรนักเรียน** มาด้วย";
  const blocks = parseFaqAnswer(raw);

  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].type, "paragraph");
  const firstLineTokens = blocks[0].lines[0];
  assert.equal(
    firstLineTokens.every((token) => token.type === "text"),
    true,
  );
  assert.ok(
    firstLineTokens[0].type === "text" &&
      firstLineTokens[0].value.includes("<script>"),
  );

  assert.equal(blocks[1].type, "list");
  assert.equal(blocks[1].items.length, 2);
  assert.equal(
    blocks[1].items[0].some(
      (token) => token.type === "link" && token.href === "https://larngear.org",
    ),
    true,
  );
  assert.equal(
    blocks[1].items[1].some(
      (token) => token.type === "bold" && token.value === "บัตรนักเรียน",
    ),
    true,
  );
});

test("tokenizeFaqInline preserves plain text with < and > comparisons and stops URLs before Thai text", () => {
  const tokens = tokenizeFaqInline("ส่วนสูง < 150 ซม. หรือ > 190 ซม.");
  assert.deepEqual(tokens, [
    { type: "text", value: "ส่วนสูง < 150 ซม. หรือ > 190 ซม." },
  ]);

  const thaiAfterUrl = tokenizeFaqInline(
    "สมัครที่ https://larngear.org/registerได้เลย",
  );
  assert.deepEqual(thaiAfterUrl, [
    { type: "text", value: "สมัครที่ " },
    {
      type: "link",
      href: "https://larngear.org/register",
      label: "https://larngear.org/register",
    },
    { type: "text", value: "ได้เลย" },
  ]);
});
