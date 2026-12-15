import { authDatabase } from "@/lib/auth/session";

export const DASHBOARD_SUMMARY_TTL_SECONDS = 30;

type DashboardSummary = {
  campers: {
    total: number;
    active: number;
    deactivated: number;
    onboardingCompleted: number;
    unassigned: number;
  };
  houses: Array<{
    id: string;
    name: string;
    memberCount: number;
    onboardingCompleted: number;
    wrapStatus: "draft" | "published" | "archived" | "unavailable";
  }>;
  messagesLast24Hours: number;
  lettersAwaitingReview: number;
  publishedFaqCount: number;
  sources: { messages: boolean; letters: boolean; wrap: boolean; faq: boolean };
  generatedAt: string;
};

let cached: { value: DashboardSummary; expiresAt: number } | undefined;
let pending: Promise<DashboardSummary> | undefined;

async function loadDashboardSummary() {
  const { data, error } = await authDatabase()
    .from("admin_dashboard_summary")
    .select("summary")
    .single<{ summary: DashboardSummary }>();
  if (error) throw error;

  // Explicitly select the API contract and cache only aggregate fields.
  const summary = data.summary;
  const { total, active, deactivated, onboardingCompleted, unassigned } =
    summary.campers;
  const { messages, letters, wrap, faq } = summary.sources;
  const value: DashboardSummary = {
    campers: { total, active, deactivated, onboardingCompleted, unassigned },
    houses: summary.houses.map(
      ({ id, name, memberCount, onboardingCompleted, wrapStatus }) => ({
        id,
        name,
        memberCount,
        onboardingCompleted,
        wrapStatus,
      }),
    ),
    messagesLast24Hours: summary.messagesLast24Hours,
    lettersAwaitingReview: summary.lettersAwaitingReview,
    publishedFaqCount: summary.publishedFaqCount,
    sources: { messages, letters, wrap, faq },
    generatedAt: summary.generatedAt,
  };
  cached = {
    value,
    expiresAt: Date.now() + DASHBOARD_SUMMARY_TTL_SECONDS * 1000,
  };
  return value;
}

export async function getDashboardSummary() {
  if (cached && Date.now() < cached.expiresAt) return cached.value;
  pending ??= loadDashboardSummary().finally(() => {
    pending = undefined;
  });
  return pending;
}
