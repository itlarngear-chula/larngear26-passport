import assert from "node:assert/strict";
import test from "node:test";
import { hasSeenWrap, markWrapSeen } from "@/lib/wrap/wrap-seen";

function withStorage(storage: unknown, run: () => void) {
  const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
  });
  try {
    run();
  } finally {
    if (before) Object.defineProperty(globalThis, "localStorage", before);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
}

test("the Wrap is announced once for each camper", () => {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
  withStorage(storage, () => {
    assert.equal(hasSeenWrap("a"), false);
    markWrapSeen("a");
    assert.equal(hasSeenWrap("a"), true);
    assert.equal(hasSeenWrap("b"), false);
  });
});

test("blocked storage does not announce it again and again", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  withStorage({ getItem: blocked, setItem: blocked }, () => {
    markWrapSeen("a");
    assert.equal(hasSeenWrap("a"), true);
  });
});
