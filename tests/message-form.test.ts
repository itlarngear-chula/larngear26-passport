import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lengthLimit,
  validateMessage,
} from "@/components/messages/message-form";
import {
  MESSAGE_CONTENT_MAX_LENGTH,
  MESSAGE_NAME_MAX_LENGTH,
} from "@/types/message";

test("validateMessage accepts text up to the limits", () => {
  assert.deepEqual(validateMessage({ name: "a", content: "b" }), {});
  assert.deepEqual(
    validateMessage({
      name: "ก".repeat(MESSAGE_NAME_MAX_LENGTH),
      content: "ก".repeat(MESSAGE_CONTENT_MAX_LENGTH),
    }),
    {},
  );
});

test("validateMessage asks for each blank field", () => {
  const nameError = { name: "กรุณากรอกชื่อของคุณ" };
  const contentError = { content: "กรุณาพิมพ์ข้อความของคุณ" };

  assert.deepEqual(validateMessage({ name: "", content: "hi" }), nameError);
  assert.deepEqual(validateMessage({ name: "a", content: "" }), contentError);
  // Spaces and line breaks alone are blank too, like on the server.
  assert.deepEqual(validateMessage({ name: "  ", content: " \n " }), {
    ...nameError,
    ...contentError,
  });
});

test("validateMessage refuses text over the limits, counted after trimming", () => {
  const name = "ก".repeat(MESSAGE_NAME_MAX_LENGTH);
  const content = "ก".repeat(MESSAGE_CONTENT_MAX_LENGTH);

  assert.deepEqual(
    validateMessage({ name: ` ${name} `, content: ` ${content} ` }),
    {},
  );
  assert.deepEqual(
    validateMessage({ name: `${name}ก`, content: `${content}ก` }),
    {
      name: "ชื่อต้องไม่เกิน 10 ตัวอักษร",
      content: "ข้อความต้องไม่เกิน 120 ตัวอักษร",
    },
  );
});

test("lengthLimit counts after trimming, like the API", () => {
  assert.deepEqual(lengthLimit("", 10), { counter: 10, maxLength: 10 });
  assert.deepEqual(lengthLimit("abc", 10), { counter: 7, maxLength: 10 });
  // Spaces at the ends cost nothing, and leave room for 10 real characters.
  assert.deepEqual(lengthLimit("  abc \n", 10), { counter: 7, maxLength: 14 });
  assert.deepEqual(lengthLimit("   ", 10), { counter: 10, maxLength: 13 });
  // A paste of many spaces does not raise the cap past twice the limit.
  assert.deepEqual(lengthLimit(" ".repeat(10_000), 10), {
    counter: 10,
    maxLength: 20,
  });
});
