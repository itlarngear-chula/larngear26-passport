import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Match the app's TS alias/extension resolution when Node runs source tests.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server")
      return nextResolve("next/server.js", context);
    let url;
    if (specifier.startsWith("@/"))
      url = new URL(`../src/${specifier.slice(2)}`, import.meta.url);
    else if (specifier.startsWith(".") && context.parentURL)
      url = new URL(specifier, context.parentURL);
    if (
      url &&
      !/\.[cm]?[jt]sx?$/.test(url.pathname) &&
      existsSync(fileURLToPath(url) + ".ts")
    )
      return nextResolve(url.href + ".ts", context);
    return nextResolve(specifier, context);
  },
});
