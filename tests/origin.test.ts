import { test } from "node:test";
import assert from "node:assert/strict";
import { requireSameOrigin } from "../src/lib/auth/guards.ts";

for (const [headers, accepted] of [
  [{ origin: "https://camp.example" }, true],
  [{ "sec-fetch-site": "same-origin" }, true],
  [{ origin: "https://camp.example", "sec-fetch-site": "same-origin" }, true],
  [{ origin: "https://camp.example", "sec-fetch-site": "none" }, true],
  [{}, false],
  [{ origin: "null" }, false],
  [{ origin: "https://evil.example" }, false],
  [
    { origin: "https://sibling.camp.example", "sec-fetch-site": "same-site" },
    false,
  ],
  [{ origin: "https://evil.example", "sec-fetch-site": "same-origin" }, false],
  [{ origin: "https://camp.example", "sec-fetch-site": "cross-site" }, false],
  [{ origin: "http://camp.example" }, false],
  [{ origin: "https://camp.example:8443" }, false],
] as Array<[Record<string, string>, boolean]>) {
  test(`origin guard ${JSON.stringify(headers)}`, () => {
    const result = requireSameOrigin(
      new Request("https://camp.example/api/auth/logout", {
        method: "POST",
        headers,
      }),
    );
    assert.equal(result.ok, accepted);
    if (!result.ok) {
      assert.equal(result.response.status, 403);
      assert.equal(result.response.headers.get("set-cookie"), null);
    }
  });
}
