"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AvatarPicker } from "@/components/setup/AvatarPicker";
import {
  findUploadedKey,
  isSetupAvatarKey,
} from "@/components/setup/setup-form";
import { useUpdateProfile, useUploadAvatar } from "@/hooks/useProfile";
import { prepareAvatarImage } from "@/lib/camper/avatar-image";
import { buildStorageAvatarKey } from "@/lib/camper/avatar-keys";
import type { CamperProfile } from "@/types/camper";
import { ProfileDialog } from "./ProfileDialog";
import { SAVE_FAILED_MESSAGE, avatarErrorMessage } from "./profile-form";

type AvatarDialogProps = {
  profile: CamperProfile;
  /** A photo was saved, with its new avatar key. */
  onUploaded: (avatarKey: string, image: Blob) => void;
  onClose: () => void;
};

/** A picked photo, not uploaded yet. `key` stands for it in the picker. */
type PickedPhoto = { key: string; image: Blob; previewUrl: string };

/**
 * Choose a preset picture or a photo. Not in Figma: the edit popup's frame
 * around the setup page's picker. Mount it to open it.
 *
 * The photo is uploaded on "บันทึก", not when picked: the API replaces the
 * old photo at once, so "ยกเลิก" could not bring it back.
 */
export function AvatarDialog({
  profile,
  onUploaded,
  onClose,
}: AvatarDialogProps) {
  const [savedKey] = useState(() =>
    isSetupAvatarKey(profile.avatarKey) ? profile.avatarKey : null,
  );
  const [avatarKey, setAvatarKey] = useState(savedKey);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateProfile();
  const upload = useUploadAvatar();
  const isSaving = update.isPending || upload.isPending;
  // isPending updates a moment later, so very fast taps would send twice.
  const isSavingRef = useRef(false);

  // Free the preview when another photo replaces it, or on closing.
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.previewUrl);
    },
    [photo],
  );

  async function handlePickFile(file: File) {
    setError(null);
    setIsPreparing(true);
    try {
      const image = await prepareAvatarImage(file);
      const key = buildStorageAvatarKey(profile.id);
      setPhoto({ key, image, previewUrl: URL.createObjectURL(image) });
      setAvatarKey(key);
    } catch (err) {
      setError(avatarErrorMessage(err));
    } finally {
      setIsPreparing(false);
    }
  }

  async function handleSave() {
    if (isSavingRef.current) return;
    if (avatarKey === savedKey) return onClose();

    const newPhoto = photo?.key === avatarKey ? photo : null;
    isSavingRef.current = true;
    setError(null);
    try {
      if (newPhoto) {
        const saved = await upload.mutateAsync(newPhoto.image);
        onUploaded(saved.avatarKey, newPhoto.image);
      } else {
        await update.mutateAsync({ avatarKey });
      }
      toast.success("เปลี่ยนรูปโปรไฟล์เรียบร้อยแล้ว");
      onClose();
    } catch (err) {
      isSavingRef.current = false;
      setError(newPhoto ? avatarErrorMessage(err) : SAVE_FAILED_MESSAGE);
    }
  }

  return (
    <ProfileDialog
      title="เปลี่ยนรูปโปรไฟล์"
      error={error}
      isSaving={isSaving}
      canSave={!isPreparing}
      onClose={onClose}
      onSave={() => void handleSave()}
    >
      <AvatarPicker
        value={avatarKey}
        onChange={(key) => {
          setError(null);
          setAvatarKey(key);
        }}
        uploadedKey={photo?.key ?? findUploadedKey(savedKey)}
        uploadPreview={photo?.previewUrl ?? null}
        onPickFile={(file) => void handlePickFile(file)}
        uploading={isPreparing}
        // Shown by the popup instead: the picker's text is for light pages.
        error={null}
        disabled={isSaving}
      />
    </ProfileDialog>
  );
}
