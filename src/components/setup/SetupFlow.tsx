"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/SelectField";
import { TextField } from "@/components/ui/TextField";
import { DEPARTMENT_OPTIONS, isDepartmentChoice } from "@/config/departments";
import {
  useCompleteOnboarding,
  useProfile,
  useUploadAvatar,
} from "@/hooks/useProfile";
import { toProfileFormErrors } from "@/lib/api/camper";
import { ApiError } from "@/lib/api/request";
import {
  AvatarImageError,
  prepareAvatarImage,
} from "@/lib/camper/avatar-image";
import { PROFILE_LIMITS, type CamperProfileResponse } from "@/types/camper";
import { AvatarPicker } from "./AvatarPicker";
import {
  MESSAGES,
  avatarAfterUpload,
  draftStorageKey,
  findUploadedKey,
  initialSetupValues,
  isSetupField,
  localizeFieldError,
  parseDraft,
  serializeDraft,
  skipOnboardingInput,
  toOnboardingInput,
  validateSetup,
  type SetupFieldErrors,
  type SetupValues,
} from "./setup-form";

function readDraft(camperId: string) {
  try {
    return parseDraft(localStorage.getItem(draftStorageKey(camperId)));
  } catch {
    return null; // Storage blocked (e.g. private mode): start fresh.
  }
}

function writeDraft(camperId: string, values: SetupValues | null) {
  try {
    const key = draftStorageKey(camperId);
    if (values === null) localStorage.removeItem(key);
    else localStorage.setItem(key, serializeDraft(values));
  } catch {
    // Resume is best effort.
  }
}

function uploadErrorMessage(error: unknown) {
  if (error instanceof AvatarImageError) {
    if (error.code === "NOT_AN_IMAGE") return MESSAGES.avatarNotImage;
    if (error.code === "UNREADABLE") return MESSAGES.avatarUnreadable;
    return MESSAGES.avatarTooLarge;
  }
  if (error instanceof ApiError) {
    if (error.code === "PAYLOAD_TOO_LARGE") return MESSAGES.avatarTooLarge;
    if (error.code === "VALIDATION_ERROR") return MESSAGES.avatarUnreadable;
  }
  return MESSAGES.avatarUploadFailed;
}

/** /setup: create the profile. OnboardingGate loads the profile first. */
export function SetupFlow() {
  const { data } = useProfile();
  if (!data) return null;
  return <SetupForm data={data} />;
}

function SetupForm({ data }: { data: CamperProfileResponse }) {
  const camperId = data.profile.id;
  const [values, setValues] = useState<SetupValues>(() =>
    initialSetupValues(data.profile, readDraft(camperId)),
  );
  const [errors, setErrors] = useState<SetupFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  // The server saves an upload at once, so it can also be in the profile while
  // the draft has another choice.
  const [uploadedKey, setUploadedKey] = useState(() =>
    findUploadedKey(values.avatarKey, data.profile.avatarKey),
  );
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  const complete = useCompleteOnboarding();
  const upload = useUploadAvatar();
  const uploading = preparing || upload.isPending;
  // Saving, or done and waiting for OnboardingGate to leave /setup.
  const busy = complete.isPending || complete.isSuccess;
  // isPending updates a moment later, so very fast taps would send twice.
  const savingRef = useRef(false);

  // Resume: keep the draft in step with what's on screen.
  useEffect(() => {
    if (!complete.isSuccess) writeDraft(camperId, values);
  }, [camperId, values, complete.isSuccess]);

  // Free the previous local preview when it's replaced or on leaving.
  useEffect(
    () => () => {
      if (uploadPreview) URL.revokeObjectURL(uploadPreview);
    },
    [uploadPreview],
  );

  function update<K extends keyof SetupValues>(key: K, value: SetupValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function pickFile(file: File) {
    const keyBefore = values.avatarKey;
    setUploadError(null);
    setPreparing(true);
    let image: Blob;
    try {
      image = await prepareAvatarImage(file);
    } catch (err) {
      setUploadError(uploadErrorMessage(err));
      return;
    } finally {
      setPreparing(false);
    }
    try {
      const { avatarKey } = await upload.mutateAsync(image);
      setUploadedKey(avatarKey);
      setUploadPreview(URL.createObjectURL(image));
      setValues((prev) => ({
        ...prev,
        avatarKey: avatarAfterUpload(keyBefore, prev.avatarKey, avatarKey),
      }));
      setErrors((prev) => ({ ...prev, avatarKey: undefined }));
    } catch (err) {
      setUploadError(uploadErrorMessage(err));
    }
  }

  async function save(body: Parameters<typeof complete.mutateAsync>[0]) {
    if (savingRef.current) return;
    savingRef.current = true;
    setFormError(null);
    try {
      await complete.mutateAsync(body);
      writeDraft(camperId, null);
      toast.success("สร้างโปรไฟล์เรียบร้อย ยินดีต้อนรับ!");
      // OnboardingGate sees onboardingCompleted and leaves /setup.
    } catch (err) {
      savingRef.current = false;
      const result = toProfileFormErrors(err);
      const fieldErrors: SetupFieldErrors = {};
      let otherError: string | null = null;
      for (const [field, message] of Object.entries(result.fieldErrors)) {
        if (!message) continue;
        if (isSetupField(field))
          fieldErrors[field] = localizeFieldError(field, message);
        else otherError ??= message;
      }
      setErrors(fieldErrors);
      if (fieldErrors.avatarKey) setUploadError(fieldErrors.avatarKey);
      setFormError(result.formError ?? otherError);
      focusFirstError(fieldErrors);
    }
  }

  function focusFirstError(fieldErrors: SetupFieldErrors) {
    const field = (["displayName", "department"] as const).find(
      (f) => fieldErrors[f],
    );
    if (field)
      document.querySelector<HTMLElement>(`[data-field="${field}"]`)?.focus();
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || uploading) return;
    const found = validateSetup(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirstError(found);
    void save(toOnboardingInput(values));
  }

  function skip() {
    if (busy || uploading) return;
    setErrors({});
    void save(skipOnboardingInput(data.profile));
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-busy={busy}
      className="relative mx-auto flex w-full max-w-md flex-1 flex-col overflow-x-clip px-6 pt-6 pb-10 md:flex-none md:py-16"
    >
      {/* Back is hidden until there's a page before this one. */}
      <div className="flex h-12 items-center justify-end">
        <button
          type="button"
          onClick={skip}
          disabled={busy || uploading}
          className="text-button text-neon-blue focus-visible:outline-neon-cyan rounded px-2 py-1 underline-offset-2 hover:underline focus-visible:outline-2 disabled:opacity-50"
        >
          ข้าม
        </button>
      </div>

      <h1 className="text-th-h1 text-background-900 mt-4 text-center">
        สร้างโปรไฟล์กันสักหน่อย
      </h1>

      <div className="mt-8">
        <AvatarPicker
          value={values.avatarKey}
          onChange={(key) => {
            setUploadError(null);
            update("avatarKey", key);
          }}
          uploadedKey={uploadedKey}
          uploadPreview={uploadPreview}
          onPickFile={(file) => void pickFile(file)}
          uploading={uploading}
          error={uploadError}
          disabled={busy}
        />
      </div>

      <div className="mt-6 mb-10 flex flex-col gap-6">
        <TextField
          data-field="displayName"
          label="ชื่อที่แสดง"
          placeholder={data.profile.nickname ?? "เช่น น้องลานเกียร์"}
          hint={`รบกวนไม่ใช้คำหยาบคาย ยาวไม่เกิน ${PROFILE_LIMITS.displayNameMax} ตัวอักษร`}
          name="displayName"
          autoComplete="nickname"
          maxLength={PROFILE_LIMITS.displayNameMax}
          value={values.displayName}
          onChange={(e) => update("displayName", e.target.value)}
          onClear={() => update("displayName", "")}
          error={errors.displayName}
          disabled={busy}
        />

        <SelectField
          data-field="department"
          label="ภาควิชาที่อยากเข้า"
          options={DEPARTMENT_OPTIONS}
          value={values.department}
          onChange={(v) => {
            if (isDepartmentChoice(v)) update("department", v);
          }}
          error={errors.department}
          disabled={busy}
        />

        {formError && (
          <p role="alert" className="text-body-sm text-status-error">
            {formError}
          </p>
        )}
      </div>

      <Button
        type="submit"
        disabled={busy || uploading}
        className="mt-auto w-full"
        size="lg"
      >
        {busy ? "กำลังบันทึก…" : "เสร็จสิ้น"}
      </Button>
    </form>
  );
}
