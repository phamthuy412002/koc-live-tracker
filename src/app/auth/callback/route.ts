import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Only paths inside this site, never another host. */
function safeNext(raw: string | undefined) {
  if (!raw) return "/";
  const path = decodeURIComponent(raw);
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/login") ? path : "/";
}

/**
 * Google sends the user back here. Only invited members get in: anyone else is signed out
 * straight away. Emails in KOC_ADMIN_EMAILS become admins on their first sign-in.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const fail = (code: string) => NextResponse.redirect(`${origin}/login?error=${code}`);
  const code = searchParams.get("code");
  if (!code) return fail(searchParams.get("error") === "access_denied" ? "cancelled" : "failed");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user?.email) return fail("failed");

  const email = data.user.email.toLowerCase();
  const meta = data.user.user_metadata ?? {};
  const admin = createAdminClient();
  const admins = (process.env.KOC_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (admins.includes(email)) {
    await admin.from("koc_members").upsert({ email, role: "admin" }, { onConflict: "email" });
  }

  const { data: member } = await admin.from("koc_members").select("email").eq("email", email).maybeSingle();
  if (!member) {
    await supabase.auth.signOut();
    return fail("not_invited");
  }
  await admin
    .from("koc_members")
    .update({
      name: (meta.full_name as string) ?? (meta.name as string) ?? null,
      avatar_url: (meta.avatar_url as string) ?? (meta.picture as string) ?? null,
      last_sign_in_at: new Date().toISOString(),
    })
    .eq("email", email);

  const res = NextResponse.redirect(`${origin}${safeNext(request.cookies.get("koc_next")?.value)}`);
  res.cookies.delete("koc_next");
  return res;
}
