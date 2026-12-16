import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Emails in KOC_ADMIN_EMAILS are admins; in password mode they may also set their own first password. */
export function isOwnerEmail(email: string) {
  return (process.env.KOC_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email);
}

/** Only paths inside this site, never another host. */
export function safeNext(raw: string | undefined | null) {
  if (!raw) return "/";
  const path = decodeURIComponent(raw);
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/login") ? path : "/";
}

export function passwordProblem(password: string) {
  return password.length < 8 ? "Mật khẩu cần ít nhất 8 ký tự." : null;
}

// shortcut: reads the first 1000 accounts, plenty for one team; page through listUsers if the team grows past that.
export async function findAccount(admin: SupabaseClient, email: string) {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error(error.message);
  return data.users.find((u) => u.email?.toLowerCase() === email) ?? null;
}

/** Creates the sign-in account, or replaces its password if it exists. */
export async function issuePassword(admin: SupabaseClient, email: string, password: string) {
  const existing = await findAccount(admin, email);
  const { error } = existing
    ? await admin.auth.admin.updateUserById(existing.id, { password })
    : await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(error.message);
}
