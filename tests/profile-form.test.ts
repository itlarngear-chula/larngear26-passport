import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BIO_TOO_LONG_MESSAGE,
  BIO_UNSUPPORTED_MESSAGE,
  SAVE_FAILED_MESSAGE,
  avatarErrorMessage,
  getChangedFields,
  toFormValues,
  toSaveErrors,
  validateProfileForm,
  type ProfileFormValues,
} from "@/components/profile/profile-form";
import { MESSAGES } from "@/components/setup/setup-form";
import { UNKNOWN_DEPARTMENT } from "@/config/departments";
import { ApiError } from "@/lib/api/request";
import { AvatarImageError } from "@/lib/camper/avatar-image";
import { createCamperMock } from "@/mocks/camper/mock-api";
import { PROFILE_LIMITS } from "@/types/camper";

const CP = "วิศวกรรมคอมพิวเตอร์ (CP&CEDT)";
const values: ProfileFormValues = {
  displayName: "ลานเกียร์ น่ารัก",
  department: CP,
  bio: "อยากรู้ดูใต้เม้น",
};

test("toFormValues starts from the saved profile", () => {
  assert.deepEqual(toFormValues(values), values);
  assert.deepEqual(
    toFormValues({ displayName: null, department: null, bio: null }),
    { displayName: "", department: UNKNOWN_DEPARTMENT, bio: "" },
  );
});

test("validateProfileForm uses the setup page's name rule", () => {
  assert.deepEqual(validateProfileForm(values), {});
  for (const displayName of ["", "   ", "\u200B"])
    assert.deepEqual(validateProfileForm({ ...values, displayName }), {
      displayName: MESSAGES.displayNameRequired,
    });

  const max = "ก".repeat(PROFILE_LIMITS.displayNameMax);
  for (const displayName of [max, ` ${max} `])
    assert.deepEqual(validateProfileForm({ ...values, displayName }), {});
  assert.deepEqual(validateProfileForm({ ...values, displayName: `${max}ก` }), {
    displayName: MESSAGES.displayNameTooLong,
  });
});

test("validateProfileForm allows an empty bio and limits its length", () => {
  const max = "ก".repeat(PROFILE_LIMITS.bioMax);
  for (const bio of ["", "  ", max, ` ${max}\n`, "a\nb", "😀"])
    assert.deepEqual(validateProfileForm({ ...values, bio }), {});
  assert.deepEqual(validateProfileForm({ ...values, bio: `${max}ก` }), {
    bio: BIO_TOO_LONG_MESSAGE,
  });
  assert.deepEqual(validateProfileForm({ ...values, bio: "a\0" }), {
    bio: BIO_UNSUPPORTED_MESSAGE,
  });
});

test("getChangedFields sends only what changed, trimmed", () => {
  assert.deepEqual(getChangedFields(values, values), {});
  assert.deepEqual(
    getChangedFields(values, {
      ...values,
      displayName: ` ${values.displayName} `,
      bio: `${values.bio}\n`,
    }),
    {},
  );
  assert.deepEqual(
    getChangedFields(values, {
      displayName: " น้องใหม่ ",
      department: UNKNOWN_DEPARTMENT,
      bio: "  ",
    }),
    { displayName: "น้องใหม่", department: null, bio: null },
  );
});

test("getChangedFields keeps a department that is not in the list", () => {
  const initial = toFormValues({ ...values, department: "ภาคที่แอดมินใส่" });
  assert.equal(initial.department, UNKNOWN_DEPARTMENT);
  assert.deepEqual(
    getChangedFields(initial, { ...initial, displayName: "น้องใหม่" }),
    { displayName: "น้องใหม่" },
  );
});

test("toSaveErrors puts API errors under their fields", () => {
  const error = new ApiError("VALIDATION_ERROR", 400, {
    details: {
      displayName: "Display name cannot be empty.",
      department: "Department must be at most 100 characters.",
      bio: "Bio must be at most 150 characters.",
    },
  });
  assert.deepEqual(toSaveErrors(error), {
    fieldErrors: {
      displayName: MESSAGES.displayNameRequired,
      department: MESSAGES.departmentInvalid,
      bio: BIO_TOO_LONG_MESSAGE,
    },
    formError: null,
  });
});

test("toSaveErrors shows one message for everything else", () => {
  for (const error of [
    new ApiError("NETWORK_ERROR", null),
    new ApiError("INTERNAL_ERROR", 500),
    new ApiError("VALIDATION_ERROR", 400, { details: { _body: "Empty." } }),
    new ApiError("VALIDATION_ERROR", 400, { details: { avatarKey: "Bad." } }),
    new Error("boom"),
  ])
    assert.deepEqual(toSaveErrors(error), {
      fieldErrors: {},
      formError: SAVE_FAILED_MESSAGE,
    });
});

test("avatarErrorMessage explains why a photo can't be used", () => {
  const cases: Array<[unknown, string]> = [
    [new AvatarImageError("NOT_AN_IMAGE"), MESSAGES.avatarNotImage],
    [new AvatarImageError("UNREADABLE"), MESSAGES.avatarUnreadable],
    [new AvatarImageError("TOO_LARGE"), MESSAGES.avatarTooLarge],
    [new ApiError("PAYLOAD_TOO_LARGE", 413), MESSAGES.avatarTooLarge],
    [new ApiError("VALIDATION_ERROR", 400), MESSAGES.avatarUnreadable],
    [new ApiError("NETWORK_ERROR", null), MESSAGES.avatarUploadFailed],
  ];
  for (const [error, message] of cases)
    assert.equal(avatarErrorMessage(error), message);
});

test("the camper mock saves, clears and checks the bio", async () => {
  const { camperApi } = createCamperMock({ scenario: "normal", latencyMs: 0 });
  const save = async (bio: string | null) =>
    (await camperApi.updateProfile({ bio })).profile.bio;

  assert.equal(await save(" hello\nworld "), "hello\nworld");
  assert.equal(await save("   "), null);
  await assert.rejects(save("a".repeat(PROFILE_LIMITS.bioMax + 1)), {
    code: "VALIDATION_ERROR",
  });
});
