"use client";

import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  ChevronRight,
  Flag,
  Mail,
  RefreshCw,
  Upload,
} from "lucide-react";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { formatAdminThaiDate } from "@/components/admin/campers/camper-admin-helpers";
import { computeOnboardingPercent } from "@/components/admin/houses/house-admin-helpers";
import { AdminButton, AdminPageHeader } from "@/components/admin/ui";
import { hasAdminRolePermission } from "@/config/admin-nav";
import { useAdminDashboard } from "@/hooks/useAdminDashboard";
import { useAuth } from "@/hooks/useAuth";
import { getAdminMockScenario, getMockAdminActor } from "@/mocks/admin/mock";
import type { AdminWrapStatus } from "@/types/admin";

function WrapStatusBadge({ status }: { status: AdminWrapStatus }) {
  if (status === "published") {
    return (
      <span className="inline-flex items-center rounded-full bg-[var(--admin-success-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-success)]">
        ● เผยแพร่
      </span>
    );
  }
  if (status === "draft") {
    return (
      <span className="inline-flex items-center rounded-full bg-[var(--admin-warning-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-warning)]">
        ● ร่าง
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[var(--admin-surface-hover)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-ink-muted)]">
      ● ยังไม่เริ่ม
    </span>
  );
}

function CardErrorFallback({
  message = "โหลดตัวเลขนี้ไม่สำเร็จ",
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  return (
    <div className="mt-2 space-y-2">
      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--admin-danger)]">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </p>
      <div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--admin-primary)] hover:underline"
        >
          <RefreshCw className="h-3 w-3" aria-hidden="true" />
          <span>ลองใหม่</span>
        </button>
      </div>
    </div>
  );
}

export function AdminDashboardClient() {
  const { user } = useAuth();
  const mockScenario = getAdminMockScenario();
  const mockActor = mockScenario ? getMockAdminActor(mockScenario) : null;

  const adminRole =
    user?.role === "admin" ? user.adminRole : (mockActor?.adminRole ?? null);
  const adminName =
    mockActor?.name ??
    (adminRole === "super_admin" ? "Super Admin" : "ผู้ดูแล");

  const dashboardQuery = useAdminDashboard();
  const data = dashboardQuery.data;
  const isLoading = dashboardQuery.isLoading;
  const hasGlobalError = Boolean(dashboardQuery.error);

  const onboardingPct = data
    ? computeOnboardingPercent(
        data.campers.active,
        data.campers.onboardingCompleted,
      )
    : 0;
  const onboardingPending = data
    ? Math.max(0, data.campers.active - data.campers.onboardingCompleted)
    : 0;
  const maxHouseMembers = Math.max(
    1,
    ...(data?.houses.map((h) => h.memberCount) ?? [1]),
  );

  const canImport = hasAdminRolePermission(adminRole, "campers.import");
  const canModerateLetters = hasAdminRolePermission(
    adminRole,
    "letters.moderate",
  );
  const canEditWrap = hasAdminRolePermission(adminRole, "wrap.edit");
  const canReadHouses = hasAdminRolePermission(adminRole, "houses.read");

  const retry = () => {
    void dashboardQuery.refetch();
  };

  return (
    <AdminPermissionGate permission="dashboard.read">
      <div className="space-y-6">
        <AdminPageHeader
          title={`สวัสดี ${adminName}`}
          subtitle={
            data
              ? `ภาพรวมค่าย ณ ${formatAdminThaiDate(data.generatedAt)}`
              : "ภาพรวมสถานะผู้เข้าค่าย บ้าน และเนื้อหาทั้งหมด"
          }
          actions={
            <AdminButton
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              disabled={dashboardQuery.isFetching}
              onClick={retry}
            >
              รีเฟรช
            </AdminButton>
          }
        />

        {/* Row 1: 4 Per-Card Isolated Summary KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* Card 1: Campers */}
          <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <p className="text-xs font-semibold text-[var(--admin-ink-muted)]">
              ผู้เข้าค่ายทั้งหมด
            </p>
            {isLoading ? (
              <div className="mt-3 space-y-2">
                <div className="h-8 w-20 animate-pulse rounded-lg bg-[var(--admin-skeleton)]" />
                <div className="h-3.5 w-32 animate-pulse rounded bg-[var(--admin-skeleton)]" />
              </div>
            ) : hasGlobalError || !data ? (
              <CardErrorFallback onRetry={retry} />
            ) : (
              <>
                <p className="mt-2 text-3xl font-extrabold text-[var(--admin-ink)]">
                  {data.campers.total.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-[var(--admin-ink-muted)]">
                  ใช้งาน {data.campers.active.toLocaleString()} · ปิดบัญชี{" "}
                  {data.campers.deactivated.toLocaleString()}
                </p>
                <Link
                  href="/admin/campers"
                  className="mt-3 inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--admin-primary)] hover:underline"
                >
                  <span>ดูรายชื่อ</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>

          {/* Card 2: Onboarding */}
          <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <p className="text-xs font-semibold text-[var(--admin-ink-muted)]">
              ตั้งค่าครั้งแรกเสร็จ
            </p>
            {isLoading ? (
              <div className="mt-3 space-y-2">
                <div className="h-8 w-20 animate-pulse rounded-lg bg-[var(--admin-skeleton)]" />
                <div className="h-3.5 w-32 animate-pulse rounded bg-[var(--admin-skeleton)]" />
              </div>
            ) : hasGlobalError || !data ? (
              <CardErrorFallback onRetry={retry} />
            ) : (
              <>
                <p className="mt-2 text-3xl font-extrabold text-[var(--admin-ink)]">
                  {data.campers.onboardingCompleted.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-[var(--admin-ink-muted)]">
                  {onboardingPct}% · ค้างอยู่{" "}
                  {onboardingPending.toLocaleString()} คน
                </p>
                <Link
                  href="/admin/campers"
                  className="mt-3 inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--admin-primary)] hover:underline"
                >
                  <span>ดูคนที่ค้าง</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>

          {/* Card 3: Messages 24h */}
          <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <p className="text-xs font-semibold text-[var(--admin-ink-muted)]">
              ข้อความ 24 ชม.
            </p>
            {isLoading ? (
              <div className="mt-3 space-y-2">
                <div className="h-8 w-20 animate-pulse rounded-lg bg-[var(--admin-skeleton)]" />
                <div className="h-3.5 w-28 animate-pulse rounded bg-[var(--admin-skeleton)]" />
              </div>
            ) : hasGlobalError || !data || !data.sources.messages ? (
              <CardErrorFallback
                message={
                  data && !data.sources.messages
                    ? "แหล่งข้อมูลข้อความยังไม่พร้อม"
                    : "โหลดตัวเลขนี้ไม่สำเร็จ"
                }
                onRetry={retry}
              />
            ) : (
              <>
                <p className="mt-2 text-3xl font-extrabold text-[var(--admin-ink)]">
                  {data.messagesLast24Hours.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-[var(--admin-ink-muted)]">
                  {data.messagesLast24Hours === 0
                    ? "ยังไม่มีข้อความใหม่"
                    : "ข้อความบนต้นคริสต์มาส"}
                </p>
                <Link
                  href="/admin/messages"
                  className="mt-3 inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--admin-primary)] hover:underline"
                >
                  <span>จัดการข้อความ</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>

          {/* Card 4: Letters awaiting review */}
          <div
            className={`rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 ${
              data && data.lettersAwaitingReview > 0
                ? "border-l-4 border-l-[var(--admin-warning)]"
                : ""
            }`}
          >
            <p className="text-xs font-semibold text-[var(--admin-ink-muted)]">
              จดหมายรอตรวจ
            </p>
            {isLoading ? (
              <div className="mt-3 space-y-2">
                <div className="h-8 w-16 animate-pulse rounded-lg bg-[var(--admin-skeleton)]" />
                <div className="h-3.5 w-28 animate-pulse rounded bg-[var(--admin-skeleton)]" />
              </div>
            ) : hasGlobalError || !data || !data.sources.letters ? (
              <CardErrorFallback
                message={
                  data && !data.sources.letters
                    ? "แหล่งข้อมูลจดหมายยังไม่พร้อม"
                    : "โหลดตัวเลขนี้ไม่สำเร็จ"
                }
                onRetry={retry}
              />
            ) : (
              <>
                <p className="mt-2 text-3xl font-extrabold text-[var(--admin-ink)]">
                  {data.lettersAwaitingReview.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-[var(--admin-ink-muted)]">
                  {data.lettersAwaitingReview === 0
                    ? "ไม่มีจดหมายค้างตรวจ"
                    : "รอตรวจสอบเนื้อหา"}
                </p>
                <Link
                  href="/admin/letters"
                  className="mt-3 inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--admin-primary)] hover:underline"
                >
                  <span>ไปตรวจ</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Row 2: Houses Chart + LG Wrap Status + FAQ Summary */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr_0.8fr]">
          {/* Members per House Bar Chart */}
          <section className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-[var(--admin-ink)]">
                สมาชิกแต่ละบ้าน
              </h2>
              <div className="flex items-center gap-3 text-[11px] text-[var(--admin-ink-muted)]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[var(--admin-primary)]" />
                  ตั้งค่าเสร็จ
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[var(--admin-primary-border)]" />
                  ทั้งหมด
                </span>
              </div>
            </div>

            {isLoading ? (
              <div className="mt-6 flex h-44 items-end justify-between gap-3">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-32 flex-1 animate-pulse rounded-lg bg-[var(--admin-skeleton)]"
                  />
                ))}
              </div>
            ) : hasGlobalError || !data ? (
              <CardErrorFallback onRetry={retry} />
            ) : (
              <div className="mt-6 grid grid-cols-8 items-end gap-2 sm:gap-3">
                {data.houses.map((house, idx) => {
                  const totalHeight = Math.max(
                    12,
                    Math.round((house.memberCount / maxHouseMembers) * 140),
                  );
                  const onboardHeight =
                    house.memberCount > 0
                      ? Math.round(
                          (house.onboardingCompleted / house.memberCount) *
                            totalHeight,
                        )
                      : 0;
                  return (
                    <Link
                      key={house.id}
                      href={`/admin/houses/${house.id}`}
                      className="group flex flex-col items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[var(--admin-primary)]"
                    >
                      <div className="flex h-[144px] w-full max-w-8 items-end justify-center">
                        <div
                          className="relative w-full overflow-hidden rounded-lg bg-[var(--admin-primary-border)] transition group-hover:opacity-90"
                          style={{ height: `${totalHeight}px` }}
                        >
                          <div
                            className="absolute inset-x-0 bottom-0 rounded-b-lg bg-[var(--admin-primary)]"
                            style={{ height: `${onboardHeight}px` }}
                          />
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[var(--admin-ink)]">
                        {idx + 1}
                      </span>
                      <span className="text-[10px] text-[var(--admin-ink-muted)]">
                        {house.onboardingCompleted}/{house.memberCount}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* LG Wrap per House */}
          <section className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[var(--admin-ink)]">
                LG Wrap ต่อบ้าน
              </h2>
              <Link
                href="/admin/wrap"
                className="text-xs font-semibold text-[var(--admin-primary)] hover:underline"
              >
                จัดการ
              </Link>
            </div>

            {isLoading ? (
              <div className="mt-4 space-y-2.5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-6 animate-pulse rounded bg-[var(--admin-skeleton)]"
                  />
                ))}
              </div>
            ) : hasGlobalError || !data || !data.sources.wrap ? (
              <CardErrorFallback
                message={
                  data && !data.sources.wrap
                    ? "แหล่งข้อมูล LG Wrap ยังไม่พร้อม"
                    : "โหลดข้อมูลไม่สำเร็จ"
                }
                onRetry={retry}
              />
            ) : (
              <ul className="mt-3 divide-y divide-[var(--admin-border-subtle)]">
                {data.houses.map((house) => (
                  <li
                    key={house.id}
                    className="flex items-center justify-between py-2 text-xs"
                  >
                    <span className="font-semibold text-[var(--admin-ink)]">
                      {house.name}
                    </span>
                    <WrapStatusBadge status={house.wrapStatus} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* FAQ Published & Unassigned Summary */}
          <section className="flex flex-col justify-between rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--admin-ink)]">
                FAQ ที่เผยแพร่
              </h2>
              {isLoading ? (
                <div className="mt-4 space-y-2">
                  <div className="h-8 w-16 animate-pulse rounded-lg bg-[var(--admin-skeleton)]" />
                  <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--admin-skeleton)]" />
                </div>
              ) : hasGlobalError || !data || !data.sources.faq ? (
                <CardErrorFallback
                  message={
                    data && !data.sources.faq
                      ? "แหล่งข้อมูล FAQ ยังไม่พร้อม"
                      : "โหลดตัวเลขนี้ไม่สำเร็จ"
                  }
                  onRetry={retry}
                />
              ) : (
                <>
                  <p className="mt-2 text-3xl font-extrabold text-[var(--admin-ink)]">
                    {data.publishedFaqCount.toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-[var(--admin-ink-muted)]">
                    คำถามที่น้องมองเห็นได้ในหน้า FAQ
                  </p>
                  <Link
                    href="/admin/faq"
                    className="mt-3 inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--admin-primary)] hover:underline"
                  >
                    <span>จัดการ FAQ</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </>
              )}
            </div>

            {data && data.campers.unassigned > 0 ? (
              <div className="mt-4 rounded-xl border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] p-3 text-xs text-[var(--admin-warning)]">
                <p className="font-bold">
                  ยังไม่มีบ้าน {data.campers.unassigned.toLocaleString()} คน
                </p>
                <Link
                  href="/admin/campers"
                  className="mt-1 inline-block font-semibold underline"
                >
                  ตรวจสอบรายชื่อ
                </Link>
              </div>
            ) : null}
          </section>
        </div>

        {/* Row 3: Permission-Gated Quick Actions */}
        <section
          aria-label="ทางลัดการทำงาน"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {canImport ? (
            <Link
              href="/admin/campers/import"
              className="flex items-center gap-2.5 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3.5 text-xs font-bold text-[var(--admin-ink)] transition hover:border-[var(--admin-primary-border)] hover:bg-[var(--admin-surface-subtle)]"
            >
              <Upload
                className="h-4 w-4 text-[var(--admin-primary)]"
                aria-hidden="true"
              />
              <span>นำเข้าผู้เข้าค่าย</span>
            </Link>
          ) : null}

          {canModerateLetters ? (
            <Link
              href="/admin/letters"
              className="flex items-center gap-2.5 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3.5 text-xs font-bold text-[var(--admin-ink)] transition hover:border-[var(--admin-primary-border)] hover:bg-[var(--admin-surface-subtle)]"
            >
              <Mail
                className="h-4 w-4 text-[var(--admin-primary)]"
                aria-hidden="true"
              />
              <span>
                ตรวจจดหมาย
                {data && data.lettersAwaitingReview > 0
                  ? ` ${data.lettersAwaitingReview} ฉบับ`
                  : ""}
              </span>
            </Link>
          ) : null}

          {canEditWrap ? (
            <Link
              href="/admin/wrap"
              className="flex items-center gap-2.5 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3.5 text-xs font-bold text-[var(--admin-ink)] transition hover:border-[var(--admin-primary-border)] hover:bg-[var(--admin-surface-subtle)]"
            >
              <BarChart3
                className="h-4 w-4 text-[var(--admin-primary)]"
                aria-hidden="true"
              />
              <span>เผยแพร่ LG Wrap</span>
            </Link>
          ) : null}

          {canReadHouses ? (
            <Link
              href="/admin/houses"
              className="flex items-center gap-2.5 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3.5 text-xs font-bold text-[var(--admin-ink)] transition hover:border-[var(--admin-primary-border)] hover:bg-[var(--admin-surface-subtle)]"
            >
              <Flag
                className="h-4 w-4 text-[var(--admin-primary)]"
                aria-hidden="true"
              />
              <span>แก้ข้อมูลบ้าน</span>
            </Link>
          ) : null}
        </section>
      </div>
    </AdminPermissionGate>
  );
}
