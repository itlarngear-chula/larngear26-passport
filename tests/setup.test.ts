import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decideOnboardingGate,
  isSetupPath,
  type GateInput,
} from "../src/components/auth/OnboardingGate.rules.ts";
import {
  MESSAGES,
  isSetupField,
  firstInvalidStep,
  initialSetupState,
  localizeFieldError,
  parseDraft,
  stepForErrors,
  toOnboardingInput,
  validateStep,
  type SetupValues,
} from "../src/components/setup/setup-form.ts";
import {
  DEPARTMENTS,
  DEPARTMENT_OPTIONS,
  UNKNOWN_DEPARTMENT,
} from "../src/config/departments.ts";
import { toProfileFormErrors } from "../src/lib/api/camper.ts";
import { ApiError } from "../src/lib/api/request.ts";
import { createCamperMock } from "../src/mocks/camper/mock-api.ts";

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

// ---- Step validation ----

const CP = "วิศวกรรมคอมพิวเตอร์ (CP)";
const VALID: SetupValues = { displayName: "  ลานเกียร์  ", department: CP };

test("the name step validates with the API's rules", () => {
  const name = (displayName: string) => ({ ...VALID, displayName });
  assert.deepEqual(validateStep("name", name(" \u200B ")), {
    displayName: MESSAGES.displayNameRequired,
  });
  assert.deepEqual(validateStep("name", name("ก".repeat(51))), {
    displayName: MESSAGES.displayNameTooLong,
  });
  // 50 after trimming is fine, like the API.
  assert.deepEqual(validateStep("name", name(` ${"ก".repeat(50)} `)), {});
  assert.deepEqual(validateStep("review", { ...name(""), department: "" }), {});
  assert.equal(firstInvalidStep(VALID), null);
  assert.equal(firstInvalidStep(name("")), "name");
});

test("a department, or ยังไม่ทราบ, must be chosen", () => {
  assert.deepEqual(validateStep("department", { ...VALID, department: "" }), {
    department: MESSAGES.departmentRequired,
  });
  assert.equal(firstInvalidStep({ ...VALID, department: "" }), "department");
  assert.deepEqual(
    validateStep("department", { ...VALID, department: UNKNOWN_DEPARTMENT }),
    {},
  );
});

test("the dropdown lists ยังไม่ทราบ then 14 departments the API accepts", () => {
  assert.equal(DEPARTMENT_OPTIONS.length, 15);
  assert.deepEqual(DEPARTMENT_OPTIONS[0], {
    value: UNKNOWN_DEPARTMENT,
    label: "ยังไม่ทราบ",
  });
  assert.equal(new Set(DEPARTMENTS).size, 14);
  for (const d of DEPARTMENTS) assert.ok(d.length <= 100 && d === d.trim(), d);
});

test("toOnboardingInput trims the name and maps ยังไม่ทราบ to null", () => {
  // No avatar step: the API leaves avatarKey as it is.
  assert.deepEqual(toOnboardingInput(VALID), {
    displayName: "ลานเกียร์",
    department: CP,
  });
  assert.deepEqual(
    toOnboardingInput({ ...VALID, department: UNKNOWN_DEPARTMENT }),
    { displayName: "ลานเกียร์", department: null },
  );
  assert.throws(() => toOnboardingInput({ ...VALID, department: "" }));
});

// ---- Resume ----

const PROFILE = { displayName: null, nickname: "Mocky", department: null };

test("a fresh start begins at step 1 with the nickname prefilled", () => {
  assert.deepEqual(initialSetupState(PROFILE, null), {
    step: "name",
    values: { displayName: "Mocky", department: "" },
  });
  assert.equal(
    initialSetupState({ ...PROFILE, displayName: "Set" }, null).values
      .displayName,
    "Set",
  );
});

test("only a listed department is prefilled from the server", () => {
  const start = (department: string | null) =>
    initialSetupState({ ...PROFILE, department }, null).values.department;
  assert.equal(start(CP), CP);
  // null can't tell ยังไม่ทราบ from never answered; old free text isn't listed.
  for (const department of [null, "คอมพิวเตอร์", UNKNOWN_DEPARTMENT])
    assert.equal(start(department), "", String(department));
});

test("a saved draft resumes at its step with its values", () => {
  const draft = parseDraft(JSON.stringify({ step: "review", values: VALID }));
  assert.deepEqual(initialSetupState(PROFILE, draft), {
    step: "review",
    values: VALID,
  });
});

test("resuming never skips an invalid step", () => {
  const draft = parseDraft(
    JSON.stringify({ step: "review", values: { ...VALID, displayName: " " } }),
  );
  assert.equal(initialSetupState(PROFILE, draft).step, "name");
});

test("a draft without a listed department asks for it again", () => {
  for (const department of [undefined, "คอมพิวเตอร์", 3]) {
    const draft = parseDraft(
      JSON.stringify({
        step: "review",
        values: { displayName: "ลานเกียร์", department },
      }),
    );
    assert.deepEqual(draft?.values, {
      displayName: "ลานเกียร์",
      department: "",
    });
    assert.equal(initialSetupState(PROFILE, draft).step, "department");
  }
});

test("malformed drafts are ignored", () => {
  for (const raw of [
    null,
    "",
    "not json",
    "null",
    JSON.stringify({ step: "nope", values: VALID }),
    JSON.stringify({ step: "name", values: { displayName: 3 } }),
    JSON.stringify({ step: "name" }),
    // Saved by earlier versions of the flow.
    JSON.stringify({ step: "avatar", values: VALID }),
  ])
    assert.equal(parseDraft(raw), null, String(raw));
});

// ---- API errors ----

test("API validation errors land on the right field and step", async () => {
  const mock = createCamperMock({ scenario: "new", latencyMs: 0 });
  const err = await mock.camperApi
    .completeOnboarding({ displayName: "   " })
    .catch((e: unknown) => e);
  const { fieldErrors, formError } = toProfileFormErrors(err);
  assert.equal(formError, null);
  assert.deepEqual(Object.keys(fieldErrors), ["displayName"]);
  assert.equal(stepForErrors(fieldErrors), "name");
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
  assert.equal(stepForErrors({ department: "x" }), "department");
  assert.equal(stepForErrors({ department: "x", displayName: "y" }), "name");
  assert.equal(stepForErrors({}), null);
});

test("fields without an input here, and non-field errors, pass through", () => {
  assert.equal(isSetupField("displayName"), true);
  assert.equal(isSetupField("department"), true);
  assert.equal(isSetupField("avatarKey"), false);
  assert.equal(
    localizeFieldError("avatarKey", "Something new."),
    "Something new.",
  );
  assert.equal(
    localizeFieldError("department", "Something new."),
    MESSAGES.departmentInvalid,
  );
  const { fieldErrors, formError } = toProfileFormErrors(
    new ApiError("VALIDATION_ERROR", 400, {
      details: { _body: "Invalid JSON body." },
    }),
  );
  assert.deepEqual(fieldErrors, {});
  assert.equal(formError, "Invalid JSON body.");
});

test("completing in mock mode marks onboarding done", async () => {
  const mock = createCamperMock({ scenario: "new", latencyMs: 0 });
  const res = await mock.camperApi.completeOnboarding(toOnboardingInput(VALID));
  assert.equal(res.profile.onboardingCompleted, true);
  assert.equal(res.profile.displayName, "ลานเกียร์");
  assert.equal(res.profile.department, CP);
});
