"use server";

import { redirect } from "next/navigation";
import { AUTH_MODE } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isOwnerEmail, passwordProblem, safeNext } from "@/lib/accounts";

const fields = (form: FormData) => ({
  email: String(form.get("email") ?? "").trim().toLowerCase(),
  password: String(form.get("password") ?? ""),
  next: String(form.get("next") ?? ""),
});

/** Signs in, then lets in only people on the members list (owners are added as admins). */
async function finish(email: string, password: string, next: string): Promise<string> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return "Email hoặc mật khẩu không đúng.";
  const admin = createAdminClient();
  if (isOwnerEmail(email)) await admin.from("koc_members").upsert({ email, role: "admin" }, { onConflict: "email" });
  const { data: member } = await admin.from("koc_members").select("email").eq("email", email).maybeSingle();
  if (!member) {
    await supabase.auth.signOut();
    return "Tài khoản này chưa được cấp quyền. Nhờ quản trị viên thêm bạn ở trang Thành viên.";
  }
  await admin.from("koc_members").update({ last_sign_in_at: new Date().toISOString() }).eq("email", email);
  redirect(safeNext(next));
}

export async function signInWithPassword(_prev: string | null, form: FormData): Promise<string | null> {
  if (AUTH_MODE !== "password") return "Trang này không dùng đăng nhập bằng mật khẩu.";
  const { email, password, next } = fields(form);
  if (!email || !password) return "Nhập email và mật khẩu.";
  return finish(email, password, next);
}

/** Owners (KOC_ADMIN_EMAILS) set their own password once, before they have an account. Everyone else gets one from an admin. */
export async function createOwnerPassword(_prev: string | null, form: FormData): Promise<string | null> {
  if (AUTH_MODE !== "password") return "Trang này không dùng đăng nhập bằng mật khẩu.";
  const { email, password, next } = fields(form);
  if (!isOwnerEmail(email)) return "Chỉ email chủ tài khoản quản trị mới tạo mật khẩu ở đây. Nhân viên nhận tài khoản từ quản trị viên.";
  const bad = passwordProblem(password);
  if (bad) return bad;
  if (password !== String(form.get("confirm") ?? "")) return "Hai lần nhập mật khẩu không khớp.";
  const { error } = await createAdminClient().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) return /already|registered|exists/i.test(error.message) ? "Email này đã có mật khẩu. Đăng nhập ở phía trên." : `Không tạo được: ${error.message}`;
  return finish(email, password, next);
}
