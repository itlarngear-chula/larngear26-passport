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

const VALID: SetupValues = { displayName: "  ลานเกียร์  " };

test("the name step validates with the API's rules", () => {
  assert.deepEqual(validateStep("name", { displayName: " \u200B " }), {
    displayName: MESSAGES.displayNameRequired,
  });
  assert.deepEqual(validateStep("name", { displayName: "ก".repeat(51) }), {
    displayName: MESSAGES.displayNameTooLong,
  });
  // 50 after trimming is fine, like the API.
  assert.deepEqual(
    validateStep("name", { displayName: ` ${"ก".repeat(50)} ` }),
    {},
  );
  assert.deepEqual(validateStep("review", { displayName: "" }), {});
  assert.equal(firstInvalidStep(VALID), null);
  assert.equal(firstInvalidStep({ displayName: "" }), "name");
});

test("toOnboardingInput sends only the trimmed display name", () => {
  // No avatar or department step: the API leaves those fields as they are.
  assert.deepEqual(toOnboardingInput(VALID), { displayName: "ลานเกียร์" });
});

// ---- Resume ----

const PROFILE = { displayName: null, nickname: "Mocky" };

test("a fresh start begins at step 1 with the nickname prefilled", () => {
  assert.deepEqual(initialSetupState(PROFILE, null), {
    step: "name",
    values: { displayName: "Mocky" },
  });
  assert.equal(
    initialSetupState({ displayName: "Set", nickname: "Mocky" }, null).values
      .displayName,
    "Set",
  );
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
    JSON.stringify({ step: "review", values: { displayName: " " } }),
  );
  assert.equal(initialSetupState(PROFILE, draft).step, "name");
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
    JSON.stringify({ step: "department", values: VALID }),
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
  assert.equal(stepForErrors({}), null);
});

test("fields without an input here, and non-field errors, pass through", () => {
  assert.equal(isSetupField("displayName"), true);
  for (const field of ["avatarKey", "department"])
    assert.equal(isSetupField(field), false, field);
  assert.equal(
    localizeFieldError("department", "Something new."),
    "Something new.",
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
});
