import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// The app has no ISR or fetch caching, so it needs no incremental cache.
export default defineCloudflareConfig();
