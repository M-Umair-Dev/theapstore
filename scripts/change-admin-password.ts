/**
 * Replaces the password hash for an existing admin.
 * Run from the project folder:
 *   $env:NEW_ADMIN_PASSWORD = 'the-new-password'
 *   $env:ADMIN_EMAIL = 'admin@theapstore.com'
 *   node --env-file=.env.local scripts/change-admin-password.ts
 */
import { hashPassword } from "../lib/password.ts";
import { getDb } from "../lib/mongodb.ts";

async function main() {
  const password = process.env.NEW_ADMIN_PASSWORD;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  if (!password || password.length < 8) {
    throw new Error("Set NEW_ADMIN_PASSWORD to at least 8 characters.");
  }
  if (!email) {
    throw new Error("Set ADMIN_EMAIL.");
  }

  const passwordHash = await hashPassword(password);
  const result = await getDb()
    .collection("users")
    .updateOne({ email, role: "admin" }, { $set: { passwordHash } });

  if (result.matchedCount !== 1) {
    throw new Error("No admin with that email.");
  }

  console.log("Password updated");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
