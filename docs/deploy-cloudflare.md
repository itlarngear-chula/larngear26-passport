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

**Build variables** (**Settings → Build → Variables and secrets**) are baked into the client bundle by `next build`, so a change takes effect only after the next build:

- `NEXT_PUBLIC_SUPABASE_URL`: the Supabase project URL, the same value as `SUPABASE_URL`. The browser uses it for uploaded avatars. Without it, every uploaded avatar shows as the default picture.
- `NEXT_PUBLIC_APP_URL`: `https://lg26-passport.larngear.org`. It is the address in the badge booth QR codes. Without it, the QR sheet uses whatever address the Admin has open.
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

The app is served only at `https://lg26-passport.larngear.org`, set by `routes` in `wrangler.jsonc`. `"workers_dev": false` turns off the `workers.dev` address. The first address, `passport.larngear.org`, redirects there through a Redirect Rule in the `larngear.org` zone.

`larngear.org` is registered at Squarespace, but its DNS is already on Cloudflare, and the root serves the camp's promo site. Don't change its nameservers.

- Create the Worker in the Cloudflare account that holds the `larngear.org` zone. A Custom Domain only attaches to a zone in the Worker's own account.
- On deploy, Cloudflare creates the DNS record and certificate for the hostname. Deploy replaces this Worker's Custom Domains with the list in `routes`, so a hostname removed from it stops serving the app.
- In Workers Builds, wrangler takes the hostname over: it replaces an existing DNS record, or another Worker's Custom Domain, on that name without asking. Check that nothing else uses a hostname before adding it.
- A wildcard Worker route on the zone, such as `*.larngear.org/*`, also matches the app's hostname, and routes can take precedence over a Custom Domain. Narrow any such route to the hostnames it serves.
- To change the hostname, update `NEXT_PUBLIC_APP_URL` in the build variables first, then merge the `routes` change. Signed-in users sign in again on the new hostname, because cookies belong to one hostname.

## Local

`pnpm dev` is unchanged. To run the built Worker locally (WSL, Linux or macOS), put the runtime secrets in `.dev.vars` and run `pnpm cf:build && pnpm cf:preview`.
