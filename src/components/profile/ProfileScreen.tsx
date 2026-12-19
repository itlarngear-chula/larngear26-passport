"use client";

import { LogOut, Pencil } from "lucide-react";
import Link from "next/link";
import { useState, type KeyboardEvent } from "react";
import { LogoutDialog } from "@/components/auth/LogoutDialog";
import { GateStatus } from "@/components/auth/OnboardingGate";
import { HomeBottomNavigation } from "@/components/home/HomeBottomNavigation";
import { Button, buttonClassName } from "@/components/ui/Button";
import { buildLoginRedirectPath } from "@/config/routes";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { getApiErrorMessage } from "@/lib/api/request";
import { resolveAvatarUrl } from "@/lib/camper/avatar-keys";
import { cn } from "@/lib/cn";
import { AvatarDialog } from "./AvatarDialog";
import { EditProfileDialog } from "./EditProfileDialog";
import { ProfileActions } from "./ProfileActions";
import { ProfileCard } from "./ProfileCard";
import { ProfileHeader } from "./ProfileHeader";

const TABS = [
  { id: "main", label: "หลัก" },
  { id: "badges", label: "เหรียญตรา" },
] as const;

type ProfileTab = (typeof TABS)[number]["id"];

type ProfileScreenProps = {
  initialTab: ProfileTab;
};

/**
 * The signed-in camper's profile (IT-130). OnboardingGate loads it first and
 * shows its loading and error states.
 */
export function ProfileScreen({ initialTab }: ProfileScreenProps) {
  const { data } = useProfile();
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const [dialog, setDialog] = useState<
    "edit" | "bio" | "avatar" | "logout" | null
  >(null);
  // The photo just uploaded, shown without waiting for the download. The
  // mock needs it too: it has nowhere to store the photo.
  const [uploaded, setUploaded] = useState<{
    avatarKey: string;
    url: string;
  } | null>(null);

  if (!data) return <NoSession />;
  const { profile } = data;
  const closeDialog = () => setDialog(null);

  return (
    // pb-28 keeps the logout button above the fixed bottom navigation.
    <main className="bg-background-900 min-h-dvh flex-1 overflow-x-clip pb-28">
      <ProfileHeader
        profile={profile}
        avatarUrl={
          uploaded?.avatarKey === profile.avatarKey
            ? uploaded.url
            : resolveAvatarUrl(profile.avatarKey)
        }
        onChangeAvatar={() => setDialog("avatar")}
      />

      <div className="mx-auto max-w-[600px]">
        <div className="px-6 pt-6 pb-4">
          <ProfileActions onEdit={() => setDialog("edit")} />
        </div>
        <Tabs value={tab} onChange={setTab} />

        <div
          role="tabpanel"
          id="profile-panel"
          aria-labelledby={`profile-tab-${tab}`}
          className="flex flex-col gap-6 px-6 pt-8"
        >
          {tab === "main" ? (
            <>
              {/* Hidden until the API has a bio: saving one would fail. */}
              {profile.bio !== undefined && (
                <BioCard bio={profile.bio} onEdit={() => setDialog("bio")} />
              )}
              {/* TRACKED-IT-224: BadgePreview replaces this empty card. */}
              <ProfileCard
                title="เหรียญตรา"
                art="corners"
                action={
                  <button
                    type="button"
                    onClick={() => setTab("badges")}
                    className="text-button text-plain-mint focus-visible:outline-neon-cyan rounded focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    ดูทั้งหมด
                  </button>
                }
                className="min-h-80"
              />
            </>
          ) : (
            <>
              {/* TRACKED-IT-224: BadgeCollection replaces these empty cards. */}
              <ProfileCard
                title="ปลดล็อกแล้ว"
                art="wave"
                className="min-h-80"
              />
              <ProfileCard
                title="ยังไม่ปลดล็อก"
                art="corners"
                className="min-h-80"
              />
            </>
          )}
        </div>

        <div className="px-6 pt-6">
          <Button
            size="sm"
            leftIcon={<LogOut aria-hidden />}
            onClick={() => setDialog("logout")}
            className="border-base-muted h-11 w-full border bg-transparent"
          >
            ออกจากระบบ
          </Button>
        </div>
      </div>

      {(dialog === "edit" || dialog === "bio") && (
        <EditProfileDialog
          profile={profile}
          startAtBio={dialog === "bio"}
          onClose={closeDialog}
        />
      )}
      {dialog === "avatar" && (
        <AvatarDialog
          profile={profile}
          onUploaded={(avatarKey, image) =>
            setUploaded({ avatarKey, url: URL.createObjectURL(image) })
          }
          onClose={closeDialog}
        />
      )}
      <LogoutDialog open={dialog === "logout"} onOpenChange={closeDialog} />
      <HomeBottomNavigation />
    </main>
  );
}

/**
 * OnboardingGate also renders the page when nobody is signed in. The route
 * proxy normally redirects before that, but not when the session check fails
 * (e.g. offline) or in mock mode.
 */
function NoSession() {
  const { error, refresh } = useAuth();

  return (
    <GateStatus>
      {error ? (
        <>
          <p role="alert">{getApiErrorMessage(error)}</p>
          <Button size="sm" onClick={() => void refresh()}>
            ลองอีกครั้ง
          </Button>
        </>
      ) : (
        <Link
          href={buildLoginRedirectPath("camper", "/profile")}
          className={buttonClassName({ size: "sm" })}
        >
          เข้าสู่ระบบ
        </Link>
      )}
    </GateStatus>
  );
}

type TabsProps = {
  value: ProfileTab;
  onChange: (tab: ProfileTab) => void;
};

// Figma "Profile Tabs" (UI page, 1069:2084).
function Tabs({ value, onChange }: TabsProps) {
  // With two tabs, either arrow key goes to the other one.
  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const other = value === "main" ? "badges" : "main";
    onChange(other);
    document.getElementById(`profile-tab-${other}`)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="โปรไฟล์"
      onKeyDown={handleKeyDown}
      className="border-neon-navy flex border-b px-6"
    >
      {TABS.map(({ id, label }) => {
        const isSelected = id === value;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`profile-tab-${id}`}
            aria-selected={isSelected}
            aria-controls="profile-panel"
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(id)}
            className="text-th-h4 focus-visible:outline-neon-cyan flex flex-1 justify-center focus-visible:outline-2"
          >
            <span
              className={cn(
                "border-b-2 px-2 py-3",
                isSelected
                  ? "border-plain-lavender text-plain-lavender"
                  : "text-base-muted border-transparent",
              )}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

type BioCardProps = {
  bio: string | null;
  onEdit: () => void;
};

function BioCard({ bio, onEdit }: BioCardProps) {
  return (
    <ProfileCard
      title="ประวัติ"
      art="wave"
      action={
        <button
          type="button"
          aria-label="แก้ไขประวัติ"
          onClick={onEdit}
          // after: the whole card is the target, not only the icon.
          className="text-plain-sky focus-visible:after:outline-neon-cyan outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:-outline-offset-2"
        >
          <Pencil aria-hidden className="size-4" />
        </button>
      }
    >
      <p
        className={cn(
          "text-th-h4 mt-2 wrap-anywhere whitespace-pre-line",
          !bio && "text-base-muted font-normal",
        )}
      >
        {bio || "ยังไม่มีประวัติ"}
      </p>
    </ProfileCard>
  );
}
