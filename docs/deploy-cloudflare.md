# Deploying to Cloudflare Workers

The app runs on Cloudflare Workers through the OpenNext adapter (`@opennextjs/cloudflare`). `wrangler.jsonc` configures the Worker. Its entry, `cloudflare/worker.ts`, wraps the OpenNext build and adds the Gear cron trigger.

OpenNext supports `src/proxy.ts` only experimentally. After each deploy that changes Next.js or the adapter, check that a signed-out visit to `/profile` redirects to `/login` and `/admin` to `/admin/login`.

## Build and deploy with Workers Builds

Build in Cloudflare rather than on Windows. On Windows, the OpenNext build stops at a symlink step (`EPERM`); WSL works.

In the Cloudflare dashboard, open **Workers & Pages → Create → Import a repository** and choose this repository. Cloudflare's GitHub app needs access to the organization.

| Setting        | Value            |
| -------------- | ---------------- |
| Build command  | `pnpm cf:build`  |
| Deploy command | `pnpm cf:deploy` |

Workers Builds uses Node 24 and the pnpm version in `packageManager`. pnpm rejects packages published less than a day ago, so a fresh dependency update can fail the build until then.

## Variables

**Build variables** (**Settings → Build → Variables and secrets**) are baked into the client bundle by `next build`:

- `NEXT_PUBLIC_APP_NAME`
- Leave `NEXT_PUBLIC_API_URL` and every `NEXT_PUBLIC_*_MOCK` unset.

**Runtime secrets** (**Settings → Variables and Secrets**, type **Secret**):

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_AUTH_SECRET_KEY`
- `ADMIN_LOGIN_FALLBACK_USER_ID`
- `GEAR_CRON_SECRET`

Or from a terminal, which prompts for the value: `pnpm exec wrangler secret put SUPABASE_URL`.

`AUTH_TRUSTED_IP_HEADER` is set to `CF-Connecting-IP` in `wrangler.jsonc`. Cloudflare sets that header on every request and overwrites any value a client sends. The Worker has no origin server that could be reached around it.

## Gear cron

`triggers.crons` in `wrangler.jsonc` runs every 15 minutes (UTC). Each run sends `POST /api/cron/gear` with `GEAR_CRON_SECRET` to the app inside the Worker. Wordle Gear is credited only by this job or by Super Admin's recalculation. A failed run shows as an error under the Worker's cron events.

## Custom domain

The domain's DNS must be on Cloudflare: add the domain to Cloudflare, then switch its nameservers at the registrar to the two Cloudflare gives you. Once Cloudflare shows the domain as **Active**:

1. In `wrangler.jsonc`, uncomment `routes` and set the hostname, for example `passport.example.com`.
2. Add `"workers_dev": false` so the app is served only from the custom domain.
3. Deploy. Cloudflare creates the DNS record and certificate.

## Local

`pnpm dev` is unchanged. To run the built Worker locally (WSL, Linux or macOS), put the runtime secrets in `.dev.vars` and run `pnpm cf:build && pnpm cf:preview`.
