/* eslint-disable @next/next/no-img-element */
"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Coins,
  Flag,
  Gamepad2,
  HelpCircle,
  History,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  ShieldCheck,
  User,
  Users,
  X,
} from "lucide-react";
import "@/styles/admin-theme.css";
import { LogoutDialog } from "@/components/auth/LogoutDialog";
import { useDialogFocusTrap } from "@/components/auth/useDialogFocusTrap";
import { NotifyProvider } from "@/components/providers/NotifyProvider";
import {
  buildAdminBreadcrumbs,
  getVisibleAdminNavGroups,
  isAdminNavItemActive,
  type AdminNavIconKey,
} from "@/config/admin-nav";
import { useAuth } from "@/hooks/useAuth";
import { getAdminMockScenario, getMockAdminActor } from "@/mocks/admin/mock";

function NavIcon({ icon }: { icon: AdminNavIconKey }) {
  const cls = "h-4 w-4 shrink-0";
  switch (icon) {
    case "dashboard":
      return <LayoutGrid className={cls} aria-hidden="true" />;
    case "campers":
      return <Users className={cls} aria-hidden="true" />;
    case "houses":
      return <Flag className={cls} aria-hidden="true" />;
    case "badges":
      return <QrCode className={cls} aria-hidden="true" />;
    case "gear":
      return <Coins className={cls} aria-hidden="true" />;
    case "messages":
      return <MessageSquare className={cls} aria-hidden="true" />;
    case "wrap":
      return <BarChart3 className={cls} aria-hidden="true" />;
    case "letters":
      return <Mail className={cls} aria-hidden="true" />;
    case "faq":
      return <HelpCircle className={cls} aria-hidden="true" />;
    case "wordle":
      return <Gamepad2 className={cls} aria-hidden="true" />;
    case "audit":
      return <History className={cls} aria-hidden="true" />;
    case "admins":
      return <ShieldCheck className={cls} aria-hidden="true" />;
  }
}

export interface AdminShellProps {
  children: ReactNode;
}

export function AdminShell({ children }: AdminShellProps) {
  const pathname = usePathname() ?? "/admin";
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(drawerRef, drawerOpen);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawerOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

  const mockScenario = getAdminMockScenario();
  const mockActor = mockScenario ? getMockAdminActor(mockScenario) : null;

  const adminRole =
    user?.role === "admin" ? user.adminRole : (mockActor?.adminRole ?? null);
  const adminLabel =
    mockActor?.name ??
    (adminRole === "super_admin"
      ? "Super Admin"
      : adminRole === "staff"
        ? "Staff"
        : "ผู้ดูแล");

  const navGroups = getVisibleAdminNavGroups(adminRole);
  const breadcrumbs = buildAdminBreadcrumbs(pathname);

  const renderNavList = (onNavigate?: () => void) => (
    <nav aria-label="เมนูระบบผู้ดูแล" className="flex-1 space-y-5 px-3 py-4">
      {navGroups.map((group) => (
        <div key={group.key}>
          {group.label ? (
            <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-[var(--admin-sidebar-muted)] uppercase">
              {group.label}
            </p>
          ) : null}

          <ul className="space-y-1">
            {group.items.map((item) => {
              const active = isAdminNavItemActive(item, pathname);
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition focus-visible:outline-2 focus-visible:outline-[var(--admin-sidebar-accent)] ${
                      active
                        ? "bg-[var(--admin-sidebar-active)] font-semibold text-[var(--admin-sidebar-ink)]"
                        : "font-medium text-[var(--admin-sidebar-muted)] hover:bg-[var(--admin-sidebar-surface)] hover:text-[var(--admin-sidebar-ink)]"
                    }`}
                  >
                    <NavIcon icon={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <NotifyProvider>
      <div className="flex min-h-dvh w-full bg-[var(--admin-bg)] text-[var(--admin-ink)]">
        {/* Desktop Sidebar (collapsible slide in/out) */}
        <aside
          id="admin-desktop-sidebar"
          aria-hidden={!sidebarOpen}
          className={`sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden bg-[var(--admin-sidebar-bg)] text-[var(--admin-sidebar-ink)] transition-[width,visibility] duration-300 ease-in-out motion-reduce:transition-none lg:flex print:hidden ${
            sidebarOpen ? "visible w-[232px]" : "invisible w-0"
          }`}
        >
          <div
            className={`relative flex h-full w-[232px] flex-col transition-all duration-300 ease-in-out motion-reduce:transition-none ${
              sidebarOpen
                ? "translate-x-0 opacity-100"
                : "-translate-x-4 opacity-0"
            }`}
          >
            <div className="relative z-10 px-5 pt-6 pb-4">
              <Link
                href="/admin"
                className="block min-w-0 focus-visible:outline-2 focus-visible:outline-[var(--admin-sidebar-accent)]"
              >
                <p className="truncate font-serif text-base font-bold tracking-[0.14em] text-[var(--admin-sidebar-accent)]">
                  LG PASSPORT
                </p>
                <p className="mt-0.5 text-xs text-[var(--admin-sidebar-muted)]">
                  ระบบผู้ดูแล
                </p>
              </Link>
            </div>

            <div className="relative z-10 flex flex-1 flex-col overflow-y-auto">
              {renderNavList()}
            </div>

            {/* Figma pastel swirl CI artwork at bottom-left of navy sidebar */}
            <img
              src="/images/admin/sidebar-swirl.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 left-0 z-0 h-[340px] w-full [mask-image:linear-gradient(to_top,black_60%,transparent_100%)] object-cover object-bottom opacity-55 select-none"
            />
          </div>
        </aside>

        {/* Mobile / Tablet Slide-In Drawer */}
        {drawerOpen ? (
          <div
            className="fixed inset-0 z-50 flex bg-[var(--admin-backdrop)] backdrop-blur-[1px] lg:hidden print:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="เมนูนำทางผู้ดูแล"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setDrawerOpen(false);
              }
            }}
          >
            <div
              ref={drawerRef}
              tabIndex={-1}
              className="relative flex h-full w-72 max-w-[85vw] flex-col overflow-hidden bg-[var(--admin-sidebar-bg)] text-[var(--admin-sidebar-ink)] shadow-2xl focus:outline-none"
            >
              <img
                src="/images/admin/sidebar-swirl.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute right-0 bottom-0 left-0 z-0 h-[320px] w-full [mask-image:linear-gradient(to_top,black_60%,transparent_100%)] object-cover object-bottom opacity-50 select-none"
              />
              <div className="relative z-10 flex items-center justify-between px-5 pt-6 pb-4">
                <div>
                  <p className="font-serif text-base font-bold tracking-[0.14em] text-[var(--admin-sidebar-accent)]">
                    LG PASSPORT
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--admin-sidebar-muted)]">
                    ระบบผู้ดูแล
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="ปิดเมนู"
                  className="rounded-lg p-1.5 text-[var(--admin-sidebar-muted)] hover:bg-[var(--admin-sidebar-surface)] hover:text-[var(--admin-sidebar-ink)]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="relative z-10 flex-1 overflow-y-auto">
                {renderNavList(() => setDrawerOpen(false))}
              </div>

              <div className="relative z-10 border-t border-[var(--admin-sidebar-surface)] p-4">
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--admin-sidebar-surface)] px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--admin-sidebar-ink)]">
                      {adminLabel}
                    </p>
                    <p className="truncate font-mono text-xs text-[var(--admin-sidebar-muted)]">
                      {adminRole ?? "admin"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      setLogoutOpen(true);
                    }}
                    aria-label="ออกจากระบบ"
                    className="rounded-lg p-2 text-[var(--admin-sidebar-muted)] hover:bg-[var(--admin-sidebar-active)] hover:text-[var(--admin-sidebar-ink)]"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Right Column: Top Bar + Page Canvas */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 sm:px-6 print:hidden">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="เปิดเมนูนำทาง"
                aria-expanded={drawerOpen}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--admin-border)] text-[var(--admin-ink)] hover:bg-[var(--admin-surface-hover)] lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setSidebarOpen((open) => !open)}
                aria-controls="admin-desktop-sidebar"
                aria-expanded={sidebarOpen}
                aria-label={
                  sidebarOpen ? "ซ่อนแถบเมนูด้านข้าง" : "แสดงแถบเมนูด้านข้าง"
                }
                title={sidebarOpen ? "ซ่อนเมนู" : "เปิดเมนู"}
                className="hidden h-9 w-9 items-center justify-center rounded-xl border border-[var(--admin-border)] text-[var(--admin-ink)] transition hover:bg-[var(--admin-surface-hover)] focus-visible:outline-2 focus-visible:outline-[var(--admin-primary)] lg:flex"
              >
                {sidebarOpen ? (
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <nav aria-label="Breadcrumb" className="min-w-0">
                <ol className="flex items-center gap-1.5 truncate text-sm">
                  {breadcrumbs.map((crumb, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    return (
                      <Fragment key={`${crumb.label}-${idx}`}>
                        {idx > 0 ? (
                          <li
                            aria-hidden="true"
                            className="text-[var(--admin-ink-faint)]"
                          >
                            /
                          </li>
                        ) : null}
                        <li className="truncate">
                          {crumb.href && !isLast ? (
                            <Link
                              href={crumb.href}
                              className="font-medium text-[var(--admin-ink-muted)] transition hover:text-[var(--admin-ink)]"
                            >
                              {crumb.label}
                            </Link>
                          ) : (
                            <span
                              aria-current={isLast ? "page" : undefined}
                              className="font-semibold text-[var(--admin-ink)]"
                            >
                              {crumb.label}
                            </span>
                          )}
                        </li>
                      </Fragment>
                    );
                  })}
                </ol>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-bold text-[var(--admin-ink)]">
                  {adminLabel}
                </p>
                <p className="font-mono text-[11px] text-[var(--admin-ink-muted)]">
                  {adminRole ?? "admin"}
                </p>
              </div>

              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--admin-primary)] text-[var(--admin-primary-ink)]"
              >
                <User className="h-4 w-4" />
              </span>

              <button
                type="button"
                onClick={() => setLogoutOpen(true)}
                aria-label="ออกจากระบบ"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3 text-xs font-semibold text-[var(--admin-ink)] transition hover:bg-[var(--admin-surface-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--admin-primary)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">ออกจากระบบ</span>
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>

        <LogoutDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
      </div>
    </NotifyProvider>
  );
}
