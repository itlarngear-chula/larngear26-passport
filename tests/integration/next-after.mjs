import "next/dist/server/node-environment-baseline.js";
import { workAsyncStorage } from "next/dist/server/app-render/work-async-storage.external.js";
import { workUnitAsyncStorage } from "next/dist/server/app-render/work-unit-async-storage.external.js";

// Direct Route Handler tests need a request scope and an explicit response boundary.
export async function runWithAfter(handler) {
  const callbacks = [];
  const response = await workAsyncStorage.run(
    { afterContext: { after: (callback) => callbacks.push(callback) } },
    () => workUnitAsyncStorage.run({ type: "request" }, handler),
  );
  return {
    response,
    finish: () =>
      Promise.all(callbacks.splice(0).map((callback) => callback())),
  };
}
