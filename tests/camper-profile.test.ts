import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mapCamperProfileRow,
  updateCamperProfile,
  validateOnboardingInput,
  validateProfilePatch,
} from "@/lib/camper/profile";

test("validateProfilePatch accepts valid editable fields and trims whitespace", () => {
  const res = validateProfilePatch({
    displayName: "  ลานเกียร์ น่ารัก  ",
    avatarKey: "preset:dog-1",
    department: "คอมพิวเตอร์",
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.deepEqual(res.value, {
      display_name: "ลานเกียร์ น่ารัก",
      avatar_key: "preset:dog-1",
      department: "คอมพิวเตอร์",
    });
  }
});

test("validateProfilePatch rejects read-only fields, empty/Unicode-blank strings, and over-length values", () => {
  const readOnly = validateProfilePatch({
    lgId: "LG-999",
    houseId: "00000000-0000-4000-8000-000000000002",
    displayName: "Valid Name",
  });
  assert.equal(readOnly.ok, false);
  if (!readOnly.ok) {
    assert.ok(readOnly.details.lgId);
    assert.ok(readOnly.details.houseId);
  }

  const unicodeBlank = validateProfilePatch({
    displayName: "\u00A0\u200B  ",
    avatarKey: "a".repeat(129),
    department: "d".repeat(101),
  });
  assert.equal(unicodeBlank.ok, false);
  if (!unicodeBlank.ok) {
    assert.ok(unicodeBlank.details.displayName);
    assert.ok(unicodeBlank.details.avatarKey);
    assert.ok(unicodeBlank.details.department);
  }

  const empty = validateProfilePatch({});
  assert.equal(empty.ok, false);
});

test("validateProfilePatch trims the bio, clears a blank one and limits it", () => {
  const saved = validateProfilePatch({ bio: "  บรรทัดแรก\nบรรทัดสอง  " });
  assert.deepEqual(saved, { ok: true, value: { bio: "บรรทัดแรก\nบรรทัดสอง" } });

  for (const bio of [null, "", " \n\u200B "])
    assert.deepEqual(validateProfilePatch({ bio }), {
      ok: true,
      value: { bio: null },
    });

  assert.deepEqual(validateProfilePatch({ bio: "b".repeat(150) }), {
    ok: true,
    value: { bio: "b".repeat(150) },
  });

  for (const bio of ["b".repeat(151), 42, "a\0b"]) {
    const res = validateProfilePatch({ bio });
    assert.equal(res.ok, false, String(bio));
    if (!res.ok) assert.ok(res.details.bio);
  }
});

test("validateOnboardingInput requires displayName and allows optional fields", () => {
  const missing = validateOnboardingInput({ department: "คอมพิวเตอร์" });
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.ok(missing.details.displayName);
  }

  const valid = validateOnboardingInput({
    displayName: "น้องเกียร์",
    avatarKey: "preset:2",
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.value, {
      display_name: "น้องเกียร์",
      avatar_key: "preset:2",
    });
  }
});

test("mapCamperProfileRow maps profile and nullable house summary", () => {
  const mapped = mapCamperProfileRow({
    id: "c-1",
    lg_id: "LG-001",
    first_name: "Somchai",
    last_name: "Jaidee",
    nickname: "Chai",
    display_name: "ลานเกียร์",
    avatar_key: "preset:1",
    department: "คอมพิวเตอร์",
    bio: "อยากรู้ดูใต้เม้น",
    onboarding_completed_at: "2026-12-12T10:00:00.000Z",
    house: {
      id: "h-1",
      name: "House 1",
      color: "#3F3F95",
      theme_key: "house-1",
    },
  });

  assert.equal(mapped.profile.onboardingCompleted, true);
  assert.equal(mapped.profile.displayName, "ลานเกียร์");
  assert.equal(mapped.profile.bio, "อยากรู้ดูใต้เม้น");
  assert.equal(mapped.house?.themeKey, "house-1");

  const unassigned = mapCamperProfileRow({
    id: "c-2",
    lg_id: "LG-002",
    first_name: null,
    last_name: null,
    nickname: null,
    display_name: null,
    avatar_key: null,
    department: null,
    bio: null,
    onboarding_completed_at: null,
    house: null,
  });
  assert.equal(unassigned.profile.bio, null);
  assert.equal(unassigned.profile.onboardingCompleted, false);
  assert.equal(unassigned.house, null);
});

const CAMPER_ID = "3f741db2-1394-4a2b-a3c2-557531f231e8";

/** A database that records which photos are deleted. */
function fakeDatabase({ found = true, removeFails = false } = {}) {
  const removed: Array<string> = [];
  const row = { id: CAMPER_ID, onboarding_completed_at: null, house: null };
  const query = {
    update: () => query,
    eq: () => query,
    select: () => query,
    maybeSingle: async () => ({ data: found ? row : null, error: null }),
  };
  const database = {
    from: () => query,
    storage: {
      from(bucket: string) {
        assert.equal(bucket, "avatars");
        return {
          async remove(paths: Array<string>) {
            removed.push(...paths);
            return { error: removeFails ? new Error("storage down") : null };
          },
        };
      },
    },
  };
  return { database: database as never, removed };
}

test("updateCamperProfile deletes the photo when the avatar no longer uses it", async () => {
  for (const avatar_key of ["preset:leo", null]) {
    const { database, removed } = fakeDatabase();
    await updateCamperProfile(CAMPER_ID, { avatar_key }, database);
    assert.deepEqual(removed, [`campers/${CAMPER_ID}`], String(avatar_key));
  }
});

test("updateCamperProfile keeps the photo when it is still used or nothing was saved", async () => {
  const used = fakeDatabase();
  await updateCamperProfile(
    CAMPER_ID,
    { avatar_key: `storage:campers/${CAMPER_ID}?v=1` },
    used.database,
  );
  assert.deepEqual(used.removed, []);

  const otherField = fakeDatabase();
  await updateCamperProfile(
    CAMPER_ID,
    { display_name: "Mocky" },
    otherField.database,
  );
  assert.deepEqual(otherField.removed, []);

  const noCamper = fakeDatabase({ found: false });
  const result = await updateCamperProfile(
    CAMPER_ID,
    { avatar_key: null },
    noCamper.database,
  );
  assert.equal(result, null);
  assert.deepEqual(noCamper.removed, []);
});

test("updateCamperProfile still saves when the photo can't be deleted", async (t) => {
  const logged = t.mock.method(console, "error", () => {});
  const { database } = fakeDatabase({ removeFails: true });
  const result = await updateCamperProfile(
    CAMPER_ID,
    { avatar_key: null },
    database,
  );
  assert.equal(result?.profile.id, CAMPER_ID);
  assert.equal(logged.mock.callCount(), 1);
});
