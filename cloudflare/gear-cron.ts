// Cloudflare Cron Triggers call the Worker's scheduled handler, not a URL.
// Send the run through the app's own POST /api/cron/gear so it keeps the
// route's bearer check and error handling. The host is never resolved.
const GEAR_CRON_URL = "https://cron.internal/api/cron/gear";

type FetchHandler<Env, Ctx> = (
  request: Request,
  env: Env,
  ctx: Ctx,
) => Response | Promise<Response>;

export function createGearCronHandler<
  Env extends { GEAR_CRON_SECRET?: string },
  Ctx,
>(fetchHandler: FetchHandler<Env, Ctx>) {
  return async function scheduled(_controller: unknown, env: Env, ctx: Ctx) {
    const secret = env.GEAR_CRON_SECRET;
    if (!secret) throw new Error("GEAR_CRON_SECRET is not set");

    const response = await fetchHandler(
      new Request(GEAR_CRON_URL, {
        method: "POST",
        headers: { authorization: `Bearer ${secret}` },
      }),
      env,
      ctx,
    );
    await response.body?.cancel();

    // Throwing marks the cron run as failed in the Cloudflare dashboard.
    if (!response.ok) {
      throw new Error(
        `Scheduled Gear recalculation failed with HTTP ${response.status}`,
      );
    }
  };
}
