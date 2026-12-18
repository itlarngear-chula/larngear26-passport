"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { lengthLimit } from "@/components/messages/message-form";
import { SelectField } from "@/components/ui/SelectField";
import { TextArea } from "@/components/ui/TextArea";
import { TextField } from "@/components/ui/TextField";
import { DEPARTMENT_OPTIONS, isDepartmentChoice } from "@/config/departments";
import { useUpdateProfile } from "@/hooks/useProfile";
import { PROFILE_LIMITS, type CamperProfile } from "@/types/camper";
import { ProfileDialog } from "./ProfileDialog";
import {
  getChangedFields,
  toFormValues,
  toSaveErrors,
  validateProfileForm,
  type ProfileFieldErrors,
  type ProfileFormValues,
} from "./profile-form";

type EditProfileDialogProps = {
  profile: CamperProfile;
  /** Start typing in the bio, for a camper who tapped the bio card. */
  startAtBio: boolean;
  onClose: () => void;
};

/** Edit the display name, department and bio. Mount it to open it. */
export function EditProfileDialog({
  profile,
  startAtBio,
  onClose,
}: EditProfileDialogProps) {
  const [initialValues] = useState(() => toFormValues(profile));
  const [values, setValues] = useState(initialValues);
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const departmentRef = useRef<HTMLDivElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const { mutate, isPending } = useUpdateProfile();
  // isPending updates a moment later, so very fast taps would send twice.
  const isSavingRef = useRef(false);

  useEffect(() => {
    const bio = bioRef.current;
    if (!startAtBio || !bio) return;
    bio.focus();
    bio.setSelectionRange(bio.value.length, bio.value.length);
  }, [startAtBio]);

  function handleChange<K extends keyof ProfileFormValues>(
    field: K,
    value: ProfileFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function showFieldErrors(errors: ProfileFieldErrors) {
    setFieldErrors(errors);
    if (errors.displayName) nameRef.current?.focus();
    else if (errors.department) departmentRef.current?.focus();
    else if (errors.bio) bioRef.current?.focus();
  }

  function handleSave() {
    if (isSavingRef.current) return;
    setFormError(null);
    const errors = validateProfileForm(values);
    showFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const changes = getChangedFields(initialValues, values);
    if (Object.keys(changes).length === 0) return onClose();

    isSavingRef.current = true;
    mutate(changes, {
      onSuccess: () => {
        toast.success("บันทึกโปรไฟล์เรียบร้อยแล้ว");
        onClose();
      },
      onError: (error) => {
        isSavingRef.current = false;
        const failed = toSaveErrors(error);
        showFieldErrors(failed.fieldErrors);
        setFormError(failed.formError);
      },
    });
  }

  const bioLimit = lengthLimit(values.bio, PROFILE_LIMITS.bioMax);

  return (
    <ProfileDialog
      title="แก้ไขโปรไฟล์"
      error={formError}
      isSaving={isPending}
      onClose={onClose}
      onSave={handleSave}
    >
      <div className="flex flex-col gap-4">
        <TextField
          ref={nameRef}
          tone="dark"
          label="ชื่อที่แสดง"
          placeholder={profile.nickname ?? "เช่น น้องลานเกียร์"}
          hint={`รบกวนไม่ใช้คำหยาบคาย ยาวไม่เกิน ${PROFILE_LIMITS.displayNameMax} ตัวอักษร`}
          name="displayName"
          autoComplete="nickname"
          maxLength={
            lengthLimit(values.displayName, PROFILE_LIMITS.displayNameMax)
              .maxLength
          }
          value={values.displayName}
          onChange={(e) => handleChange("displayName", e.target.value)}
          onClear={() => {
            handleChange("displayName", "");
            nameRef.current?.focus();
          }}
          error={fieldErrors.displayName}
          readOnly={isPending}
        />
        <SelectField
          ref={departmentRef}
          tone="dark"
          label="ภาควิชาที่อยากเข้า"
          options={DEPARTMENT_OPTIONS}
          value={values.department}
          onChange={(value) => {
            if (isDepartmentChoice(value)) handleChange("department", value);
          }}
          error={fieldErrors.department}
          disabled={isPending}
        />
        {/* Hidden until the API has a bio, like the card on the page. */}
        {profile.bio !== undefined && (
          <TextArea
            ref={bioRef}
            tone="dark"
            label="ประวัติ"
            name="bio"
            maxLength={bioLimit.maxLength}
            counter={`${PROFILE_LIMITS.bioMax - bioLimit.counter}/${PROFILE_LIMITS.bioMax}`}
            value={values.bio}
            onChange={(e) => handleChange("bio", e.target.value)}
            error={fieldErrors.bio}
            readOnly={isPending}
          />
        )}
      </div>
    </ProfileDialog>
  );
}
