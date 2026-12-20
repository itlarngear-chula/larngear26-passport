import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decideOnboardingGate,
  isSetupPath,
  type GateInput,
} from "../src/components/auth/OnboardingGate.rules.ts";
import {
  MESSAGES,
  avatarAfterUpload,
  avatarChoices,
  defaultDisplayName,
  findUploadedKey,
  initialSetupValues,
  isSetupAvatarKey,
  isSetupField,
  localizeFieldError,
  parseDraft,
  serializeDraft,
  skipOnboardingInput,
  toOnboardingInput,
  validateSetup,
  type SetupValues,
} from "../src/components/setup/setup-form.ts";
import { AVATAR_PRESETS, DEFAULT_AVATAR_KEY } from "../src/config/avatars.ts";
import {
  DEPARTMENTS,
  DEPARTMENT_OPTIONS,
  UNKNOWN_DEPARTMENT,
} from "../src/config/departments.ts";
import { toProfileFormErrors } from "../src/lib/api/camper.ts";
import { ApiError } from "../src/lib/api/request.ts";
import { squareCrop } from "../src/lib/camper/avatar-image.ts";
import {
  DEFAULT_AVATAR_URL,
  resolveAvatarUrl,
} from "../src/lib/camper/avatar-keys.ts";
import { createCamperMock } from "../src/mocks/camper/mock-api.ts";
import type { CamperProfile } from "../src/types/camper.ts";

// ---- OnboardingGate ----

const camper = (
  pathname: string,
  profile: GateInput["profile"],
): GateInput => ({
  pathname,
  authStatus: "authenticated",
  isCamper: true,
  profile,
});
const incomplete = { status: "success", onboardingCompleted: false } as const;
const complete = { status: "success", onboardingCompleted: true } as const;

test("gate sends an unfinished camper to /setup from every camper page", () => {
  for (const path of ["/", "/profile", "/house/members", "/setupx"])
    assert.deepEqual(decideOnboardingGate(camper(path, incomplete)), {
      type: "redirect",
      to: "/setup",
    });
  assert.deepEqual(decideOnboardingGate(camper("/setup", incomplete)), {
    type: "render",
  });
});

test("gate sends a finished camper away from /setup", () => {
  for (const path of ["/setup", "/setup/"])
    assert.deepEqual(decideOnboardingGate(camper(path, complete)), {
      type: "redirect",
      to: "/",
    });
  assert.deepEqual(decideOnboardingGate(camper("/", complete)), {
    type: "render",
  });
  assert.deepEqual(decideOnboardingGate(camper("/profile", complete)), {
    type: "render",
  });
});

test("gate never renders a page before it knows (fail closed)", () => {
  assert.deepEqual(
    decideOnboardingGate({
      pathname: "/",
      authStatus: "loading",
      isCamper: false,
      profile: { status: "pending" },
    }),
    { type: "wait" },
  );
  assert.deepEqual(decideOnboardingGate(camper("/", { status: "pending" })), {
    type: "wait",
  });
  assert.deepEqual(decideOnboardingGate(camper("/", { status: "error" })), {
    type: "error",
  });
});

test("gate keeps guests on landing and sends protected routes through login", () => {
  const guest = (pathname: string): GateInput => ({
    pathname,
    authStatus: "unauthenticated",
    isCamper: false,
    profile: { status: "pending" },
  });
  assert.deepEqual(decideOnboardingGate(guest("/")), { type: "render" });
  assert.deepEqual(decideOnboardingGate({ ...guest("/"), authError: true }), {
    type: "render",
  });
  assert.deepEqual(decideOnboardingGate(guest("/setup")), {
    type: "redirect",
    to: "/login?returnTo=%2Fsetup",
  });
  assert.deepEqual(decideOnboardingGate(guest("/profile")), {
    type: "redirect",
    to: "/login?returnTo=%2Fprofile",
  });
  assert.deepEqual(
    decideOnboardingGate({
      ...guest("/profile"),
      authError: true,
    }),
    { type: "error" },
  );
  assert.deepEqual(
    decideOnboardingGate({
      pathname: "/profile",
      authStatus: "authenticated",
      isCamper: false,
      profile: { status: "pending" },
    }),
    { type: "redirect", to: "/403" },
  );
  assert.equal(isSetupPath("/setup/x"), true);
  assert.equal(isSetupPath("/setups"), false);
});

// ---- Form ----

const CP = "วิศวกรรมคอมพิวเตอร์ (CP&CEDT)";
const UPLOAD =
  "storage:campers/3f741db2-1394-4a2b-a3c2-557531f231e8?v=1797350000000";
const VALID: SetupValues = {
  displayName: "  ลานเกียร์  ",
  department: CP,
  avatarKey: "preset:leo",
};

test("the name is validated with the API's rules", () => {
  const name = (displayName: string) => ({ ...VALID, displayName });
  assert.deepEqual(validateSetup(name(" \u200B ")), {
    displayName: MESSAGES.displayNameRequired,
  });
  assert.deepEqual(validateSetup(name("ก".repeat(51))), {
    displayName: MESSAGES.displayNameTooLong,
  });
  // 50 after trimming is fine, like the API.
  assert.deepEqual(validateSetup(name(` ${"ก".repeat(50)} `)), {});
  assert.deepEqual(validateSetup(VALID), {});
});

test("the dropdown lists ยังไม่ทราบ then 19 choices the API accepts", () => {
  assert.equal(DEPARTMENT_OPTIONS.length, 20);
  assert.deepEqual(DEPARTMENT_OPTIONS[0], {
    value: UNKNOWN_DEPARTMENT,
    label: "ยังไม่ทราบ",
  });
  assert.equal(new Set(DEPARTMENTS).size, 19);
  for (const d of DEPARTMENTS) assert.ok(d.length <= 100 && d === d.trim(), d);
});

test("เสร็จสิ้น sends every field, with ยังไม่ทราบ as null", () => {
  assert.deepEqual(toOnboardingInput(VALID), {
    displayName: "ลานเกียร์",
    department: CP,
    avatarKey: "preset:leo",
  });
  assert.deepEqual(
    toOnboardingInput({
      ...VALID,
      department: UNKNOWN_DEPARTMENT,
      avatarKey: null,
    }),
    { displayName: "ลานเกียร์", department: null, avatarKey: null },
  );
});

const PROFILE: Pick<
  CamperProfile,
  "lgId" | "firstName" | "nickname" | "displayName" | "department" | "avatarKey"
> = {
  lgId: "LG26-001",
  firstName: "Mock",
  nickname: "Mocky",
  displayName: null,
  department: null,
  avatarKey: null,
};

test("ข้าม finishes with the defaults, whatever the form holds", () => {
  assert.deepEqual(skipOnboardingInput(PROFILE), {
    displayName: "Mocky",
    department: null,
    avatarKey: null,
  });
});

test("the skip name falls back through nickname, first name and LG ID", () => {
  assert.equal(defaultDisplayName({ ...PROFILE, displayName: "Set" }), "Set");
  assert.equal(defaultDisplayName({ ...PROFILE, nickname: " " }), "Mock");
  assert.equal(
    defaultDisplayName({ ...PROFILE, nickname: null, firstName: null }),
    "LG26-001",
  );
  // Cut to 50 without splitting an emoji.
  const long = defaultDisplayName({ ...PROFILE, nickname: "😀".repeat(30) });
  assert.equal(long, "😀".repeat(25));
  assert.ok(long.length <= 50);
});

// ---- Avatars ----

test("there are 12 presets, each with its own key and image", () => {
  assert.equal(AVATAR_PRESETS.length, 12);
  assert.equal(new Set(AVATAR_PRESETS.map((p) => p.key)).size, 12);
  for (const p of AVATAR_PRESETS) {
    assert.equal(resolveAvatarUrl(p.key), p.src, p.key);
    assert.ok(p.key.length <= 128);
  }
});

test("no picture means the first preset", () => {
  assert.equal(AVATAR_PRESETS[0]?.key, DEFAULT_AVATAR_KEY);
  assert.equal(resolveAvatarUrl(DEFAULT_AVATAR_KEY), DEFAULT_AVATAR_URL);
  assert.equal(resolveAvatarUrl(null), DEFAULT_AVATAR_URL);
});

test("the carousel shows an upload first, then the presets", () => {
  const presets = AVATAR_PRESETS.map((p) => p.key);
  assert.deepEqual(avatarChoices(null), presets);
  assert.deepEqual(avatarChoices(UPLOAD), [UPLOAD, ...presets]);
});

test("an upload is still offered after another avatar is chosen", () => {
  // The draft has the new choice; the profile still has the upload.
  assert.equal(findUploadedKey("preset:leo", UPLOAD), UPLOAD);
  assert.equal(findUploadedKey(UPLOAD, null), UPLOAD);
  // Presets and keys the page doesn't offer are not uploads.
  assert.equal(findUploadedKey("preset:leo", "preset:dog-2"), null);
  assert.equal(findUploadedKey(null, "storage:../x"), null);
});

test("a finished upload is chosen, unless a preset was chosen meanwhile", () => {
  const OLD_UPLOAD = UPLOAD.replace(/v=.*/, "v=1");
  assert.equal(avatarAfterUpload(null, null, UPLOAD), UPLOAD);
  assert.equal(avatarAfterUpload("preset:leo", "preset:leo", UPLOAD), UPLOAD);
  assert.equal(avatarAfterUpload(null, "preset:leo", UPLOAD), "preset:leo");
  assert.equal(
    avatarAfterUpload(OLD_UPLOAD, "preset:leo", UPLOAD),
    "preset:leo",
  );
  // The new photo replaced the old one's file, so the old key can't stay.
  assert.equal(avatarAfterUpload("preset:leo", OLD_UPLOAD, UPLOAD), UPLOAD);
});

test("only known avatar keys are accepted", () => {
  for (const key of [null, "preset:leo", UPLOAD])
    assert.equal(isSetupAvatarKey(key), true, String(key));
  for (const key of [
    "preset:dog-2",
    "preset:nope",
    "storage:../x",
    "https://evil.test/a.png",
    3,
    undefined,
  ])
    assert.equal(isSetupAvatarKey(key), false, String(key));
});

test("photos are cropped to a centred square and never upscaled", () => {
  assert.deepEqual(squareCrop(4000, 3000), {
    sx: 500,
    sy: 0,
    side: 3000,
    size: 512,
  });
  assert.deepEqual(squareCrop(300, 801), {
    sx: 0,
    sy: 250,
    side: 300,
    size: 300,
  });
  assert.deepEqual(squareCrop(512, 512).size, 512);
});

// ---- Resume ----

test("a fresh start uses the nickname, ยังไม่ทราบ and the default picture", () => {
  assert.deepEqual(initialSetupValues(PROFILE, null), {
    displayName: "Mocky",
    department: UNKNOWN_DEPARTMENT,
    avatarKey: null,
  });
});

test("the server's values are used when the page knows them", () => {
  const start = (patch: Partial<typeof PROFILE>) =>
    initialSetupValues({ ...PROFILE, ...patch }, null);
  assert.equal(start({ department: CP }).department, CP);
  assert.equal(start({ avatarKey: UPLOAD }).avatarKey, UPLOAD);
  // Old free text, and keys the page doesn't offer, start from the default.
  assert.equal(
    start({ department: "คอมพิวเตอร์" }).department,
    UNKNOWN_DEPARTMENT,
  );
  assert.equal(start({ avatarKey: "preset:dog-2" }).avatarKey, null);
});

test("a saved draft wins where it has a value", () => {
  const draft = parseDraft(serializeDraft(VALID));
  assert.deepEqual(initialSetupValues(PROFILE, draft), VALID);
  // The default picture after an upload is kept, not replaced by the server's.
  const reset = parseDraft(serializeDraft({ ...VALID, avatarKey: null }));
  assert.equal(
    initialSetupValues({ ...PROFILE, avatarKey: UPLOAD }, reset).avatarKey,
    null,
  );
});

test("drafts from the earlier step-by-step flow still load", () => {
  const old = parseDraft(
    JSON.stringify({ step: "review", values: { displayName: "ลานเกียร์" } }),
  );
  assert.deepEqual(old, { displayName: "ลานเกียร์" });
  assert.deepEqual(initialSetupValues(PROFILE, old), {
    displayName: "ลานเกียร์",
    department: UNKNOWN_DEPARTMENT,
    avatarKey: null,
  });
});

test("bad draft fields are dropped and malformed drafts ignored", () => {
  assert.deepEqual(
    parseDraft(
      JSON.stringify({
        values: {
          displayName: "ok",
          department: "คอมพิวเตอร์",
          avatarKey: "https://evil.test/a.png",
        },
      }),
    ),
    { displayName: "ok" },
  );
  for (const raw of [
    null,
    "",
    "not json",
    "null",
    JSON.stringify({ values: null }),
    JSON.stringify({ values: { displayName: 3 } }),
    JSON.stringify({ step: "name" }),
  ])
    assert.equal(parseDraft(raw), null, String(raw));
});

// ---- API errors ----

test("API validation errors become Thai field messages", async () => {
  const mock = createCamperMock({ scenario: "new", latencyMs: 0 });
  const err = await mock.camperApi
    .completeOnboarding({ displayName: "   " })
    .catch((e: unknown) => e);
  const { fieldErrors, formError } = toProfileFormErrors(err);
  assert.equal(formError, null);
  assert.equal(
    localizeFieldError("displayName", fieldErrors.displayName!),
    MESSAGES.displayNameRequired,
  );
  assert.equal(
    localizeFieldError(
      "displayName",
      "Display name must be at most 50 characters.",
    ),
    MESSAGES.displayNameTooLong,
  );
  assert.equal(localizeFieldError("displayName", "New."), "New.");
  assert.equal(
    localizeFieldError("department", "Anything."),
    MESSAGES.departmentInvalid,
  );
  assert.equal(
    localizeFieldError("avatarKey", "Anything."),
    MESSAGES.avatarInvalid,
  );
});

test("only this page's fields count as field errors", () => {
  for (const field of ["displayName", "department", "avatarKey"])
    assert.equal(isSetupField(field), true, field);
  assert.equal(isSetupField("lgId"), false);
  const { fieldErrors, formError } = toProfileFormErrors(
    new ApiError("VALIDATION_ERROR", 400, {
      details: { _body: "Invalid JSON body." },
    }),
  );
  assert.deepEqual(fieldErrors, {});
  assert.equal(formError, "Invalid JSON body.");
});

// ---- Mock ----

test("finishing in mock mode saves every field", async () => {
  const mock = createCamperMock({ scenario: "new", latencyMs: 0 });
  const res = await mock.camperApi.completeOnboarding(toOnboardingInput(VALID));
  assert.equal(res.profile.onboardingCompleted, true);
  assert.equal(res.profile.displayName, "ลานเกียร์");
  assert.equal(res.profile.department, CP);
  assert.equal(res.profile.avatarKey, "preset:leo");
});

test("mock uploads check type and size, and save the avatar", async () => {
  const mock = createCamperMock({ scenario: "new", latencyMs: 0 });
  const code = (blob: Blob) =>
    mock.camperApi.uploadAvatar(blob).then(
      () => "ok",
      (e: ApiError) => e.code,
    );
  assert.equal(
    await code(new Blob([], { type: "image/webp" })),
    "VALIDATION_ERROR",
  );
  assert.equal(
    await code(new Blob(["x"], { type: "image/gif" })),
    "VALIDATION_ERROR",
  );
  assert.equal(
    await code(
      new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: "image/jpeg" }),
    ),
    "PAYLOAD_TOO_LARGE",
  );
  const res = await mock.camperApi.uploadAvatar(
    new Blob(["x"], { type: "image/webp" }),
  );
  assert.ok(isSetupAvatarKey(res.avatarKey));
  assert.equal(
    (await mock.camperApi.getProfile()).profile.avatarKey,
    res.avatarKey,
  );
});
