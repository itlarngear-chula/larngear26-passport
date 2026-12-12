import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

export async function main() {
  const [studentId, email, role = "staff", extra] = process.argv.slice(2);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (studentId === "--create-login-fallback") {
    if (!email || process.argv.length !== 4)
      throw new Error(
        "Usage: node scripts/create-admin.ts --create-login-fallback <email>",
      );
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password: randomBytes(32).toString("base64url") + "Aa1!",
      email_confirm: true,
    });
    if (error || !data.user)
      throw new Error("Could not create the fallback Auth account.");
    console.log(`ADMIN_LOGIN_FALLBACK_USER_ID=${data.user.id}`);
    return;
  }

  const password = process.env.LG_ADMIN_PASSWORD;
  if (
    extra ||
    !studentId ||
    !/^[0-9]{1,32}$/.test(studentId) ||
    !email ||
    (role !== "staff" && role !== "super_admin")
  ) {
    throw new Error(
      "Usage: node scripts/create-admin.ts <student-id> <email> [staff|super_admin]",
    );
  }
  if (!password || password.length < 12 || Buffer.byteLength(password) > 72) {
    throw new Error(
      "Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and LG_ADMIN_PASSWORD (at least 12 characters, at most 72 UTF-8 bytes).",
    );
  }

  const { data: existing, error: lookupError } = await supabase
    .from("admins")
    .select("id")
    .eq("student_id", studentId)
    .maybeSingle();
  if (lookupError) throw new Error("Could not check Admin registration.");
  if (existing) throw new Error("This student ID is already registered.");

  const { data: account, error: createError } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
  if (createError || !account.user)
    throw new Error(
      "Could not create the Auth account. Check the email and password policy.",
    );
  const { error: adminError } = await supabase.from("admins").insert({
    student_id: studentId,
    auth_user_id: account.user.id,
    role,
  });
  if (adminError) {
    // A network error can arrive after a successful insert. Check before rollback.
    const { data: linked, error: verifyError } = await supabase
      .from("admins")
      .select("id")
      .eq("auth_user_id", account.user.id)
      .maybeSingle();
    if (verifyError)
      throw new Error(
        `Could not verify registration. Inspect Auth user ${account.user.id} before retrying.`,
      );
    if (!linked) {
      const { error: rollbackError } = await supabase.auth.admin.deleteUser(
        account.user.id,
      );
      if (rollbackError)
        throw new Error(
          `Registration failed. Remove unlinked Auth user ${account.user.id} before retrying.`,
        );
      throw new Error(
        "Could not register the Admin. The new Auth account was removed.",
      );
    }
  }
  console.log("Admin account created.");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Admin creation failed.",
    );
    process.exitCode = 1;
  });
}
