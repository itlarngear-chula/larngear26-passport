/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag } from "lucide-react";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminPageHeader, ErrorState } from "@/components/admin/ui";
import { useAdminHouses } from "@/hooks/useAdminHouses";
import { getAdminErrorMessage, type AdminHouse } from "@/types/admin";
import { computeOnboardingPercent } from "./house-admin-helpers";

function OnboardingRing({ percent }: { percent: number }) {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (percent / 100) * circumference;

  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="shrink-0 -rotate-90"
    >
      <circle
        cx="20"
        cy="20"
        r={radius}
        fill="none"
        stroke="var(--admin-border)"
        strokeWidth="4"
      />
      <circle
        cx="20"
        cy="20"
        r={radius}
        fill="none"
        stroke="var(--admin-primary)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
      />
    </svg>
  );
}

function HouseOverviewCard({ house }: { house: AdminHouse }) {
  const [imgFailed, setImgFailed] = useState(false);
  const percent = computeOnboardingPercent(
    house.memberCount,
    house.onboardingCompleted,
  );

  return (
    <Link
      href={`/admin/houses/${house.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] transition hover:-translate-y-0.5 hover:border-[var(--admin-primary-border)] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--admin-primary)]"
    >
      {/* Top Color Band + Mascot */}
      <div
        className="relative flex h-24 items-end justify-end overflow-hidden px-4 pt-3"
        style={{
          backgroundColor: house.color || "var(--admin-primary-soft)",
        }}
      >
        {house.imageReference && !imgFailed ? (
          <img
            src={house.imageReference}
            alt=""
            aria-hidden="true"
            onError={() => setImgFailed(true)}
            className="h-20 w-20 object-contain drop-shadow-sm transition group-hover:scale-105"
          />
        ) : (
          <span
            aria-hidden="true"
            className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--admin-surface)] text-[var(--admin-ink)] opacity-85"
          >
            <Flag className="h-5 w-5" />
          </span>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h2 className="text-base font-extrabold text-[var(--admin-ink)]">
            {house.name}
          </h2>
          <p className="mt-1 line-clamp-2 text-xs text-[var(--admin-ink-muted)]">
            {house.motto ? `“${house.motto}”` : "ยังไม่ได้ตั้งคำขวัญประจำบ้าน"}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--admin-border-subtle)] pt-3">
          <div>
            <span className="text-lg font-extrabold text-[var(--admin-ink)]">
              {house.memberCount.toLocaleString()}
            </span>{" "}
            <span className="text-xs text-[var(--admin-ink-muted)]">คน</span>
          </div>

          <div className="flex items-center gap-2">
            <OnboardingRing percent={percent} />
            <div className="text-right text-[11px] leading-tight">
              <p className="text-[var(--admin-ink-muted)]">ตั้งค่าเสร็จ</p>
              <p className="font-bold text-[var(--admin-ink)]">{percent}%</p>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function AdminHousesClient() {
  const housesQuery = useAdminHouses();
  const houses = housesQuery.data?.items ?? [];
  const totalMembers = houses.reduce((sum, h) => sum + h.memberCount, 0);

  return (
    <AdminPermissionGate permission="houses.read">
      <div className="space-y-6">
        <AdminPageHeader
          title="บ้าน"
          subtitle={`${houses.length} บ้าน · ${totalMembers.toLocaleString()} คน · ย้ายบ้านทำได้จากหน้าผู้เข้าค่ายเท่านั้น`}
        />

        {housesQuery.error ? (
          <ErrorState
            title="โหลดข้อมูลบ้านไม่สำเร็จ"
            description={getAdminErrorMessage(housesQuery.error)}
            onRetry={() => void housesQuery.refetch()}
          />
        ) : housesQuery.isLoading ? (
          <div
            role="status"
            aria-label="กำลังโหลดข้อมูล 8 บ้าน"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-skeleton)]"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {houses.map((house) => (
              <HouseOverviewCard key={house.id} house={house} />
            ))}
          </div>
        )}
      </div>
    </AdminPermissionGate>
  );
}
