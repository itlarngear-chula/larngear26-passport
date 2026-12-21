"use client";

import { LogOut } from "lucide-react";
import dynamic from "next/dynamic";
import { useState, type KeyboardEvent } from "react";
import { LogoutDialog } from "@/components/auth/LogoutDialog";
import { BadgeCollection } from "@/components/badges/BadgeCollection";
import { BadgePreview } from "@/components/badges/BadgePreview";
import { HomeBottomNavigation } from "@/components/home/HomeBottomNavigation";
import { Button } from "@/components/ui/Button";
import { useProfile } from "@/hooks/useProfile";
import { resolveAvatarUrl } from "@/lib/camper/avatar-keys";
import { cn } from "@/lib/cn";
import { AvatarDialog } from "./AvatarDialog";
import { BioCard } from "./BioCard";
import { EditProfileDialog } from "./EditProfileDialog";
import { ProfileActions } from "./ProfileActions";
import { ProfileHeader } from "./ProfileHeader";

const TABS = [
  { id: "main", label: "หลัก" },
  { id: "badges", label: "เหรียญตรา" },
] as const;

type ProfileTab = (typeof TABS)[number]["id"];

// The share card renderer only loads when the camper opens Share (IT-240).
const ShareDialog = dynamic(() =>
  import("./share/ShareDialog").then((mod) => mod.ShareDialog),
);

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
    "edit" | "bio" | "avatar" | "share" | "logout" | null
  >(null);
  // The photo just uploaded, shown without waiting for the download. The
  // mock needs it too: it has nowhere to store the photo.
  const [uploaded, setUploaded] = useState<{
    avatarKey: string;
    url: string;
  } | null>(null);

  if (!data) return null;
  const { profile } = data;
  const closeDialog = () => setDialog(null);
  const avatarUrl =
    uploaded?.avatarKey === profile.avatarKey
      ? uploaded.url
      : resolveAvatarUrl(profile.avatarKey);

  return (
    // pb-28 keeps the logout button above the fixed bottom navigation.
    <main className="bg-background-900 min-h-dvh flex-1 overflow-x-clip pb-28">
      <ProfileHeader
        profile={profile}
        avatarUrl={avatarUrl}
        onChangeAvatar={() => setDialog("avatar")}
        onShare={() => setDialog("share")}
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
              <BioCard bio={profile.bio} onEdit={() => setDialog("bio")} />
              <BadgePreview
                onViewAll={() => setTab("badges")}
                onShare={() => setDialog("share")}
              />
            </>
          ) : (
            <BadgeCollection />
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
      {dialog === "share" && (
        <ShareDialog data={data} avatarUrl={avatarUrl} onClose={closeDialog} />
      )}
      <LogoutDialog open={dialog === "logout"} onOpenChange={closeDialog} />
      <HomeBottomNavigation />
    </main>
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
