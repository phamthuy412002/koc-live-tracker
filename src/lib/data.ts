import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";
import type { ContentItem, Contract, Koc, Sample, Session, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  cart_rule: "session",
  min_cart_ratio: 0.7,
  min_session_minutes: 10,
  merge_same_day: true,
  exclude_outside_contract: true,
};

/** Signed-in member, or a redirect to /login. Returns the client for further queries. */
/** "google": Google sign-in. "password": email + password accounts that admins issue. Empty: one shared site password. */
export const AUTH_MODE = process.env.AUTH_MODE === "google" || process.env.AUTH_MODE === "password" ? process.env.AUTH_MODE : null;
export const AUTH_ON = AUTH_MODE !== null;

export type Me = { email: string; name: string | null; avatar: string | null; role: "admin" | "member" | null };

/**
 * Called by the layout, the page and every widget on it: cache() runs it once per request.
 * getClaims() checks the session token locally (the project signs with ES256), so no Auth round trip.
 */
export const requireMember = cache(async () => {
  // Every page shows live data and today's date: render at request time.
  await connection();
  if (!AUTH_ON) {
    // Google sign-in not turned on yet: the server reads with the service role; the proxy guards the site.
    const me: Me = { email: "", name: null, avatar: null, role: "admin" };
    return { supabase: createAdminClient(), user: { email: "" } as { email?: string }, me, isMember: true, isAdmin: true };
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  const email = String(claims.email ?? "").toLowerCase();
  const { data: row } = await supabase.from("koc_members").select("role").eq("email", email).maybeSingle();
  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const me: Me = {
    email,
    name: (meta.full_name as string) ?? (meta.name as string) ?? null,
    avatar: (meta.avatar_url as string) ?? (meta.picture as string) ?? null,
    role: (row?.role as Me["role"]) ?? null,
  };
  return { supabase, user: { id: claims.sub, email }, me, isMember: !!row, isAdmin: row?.role === "admin" };
});

/** Members page and member changes: admins only. */
export async function requireAdmin() {
  const ctx = await requireMember();
  if (!ctx.isAdmin) redirect("/");
  return ctx;
}

export async function loadCore(sessionsFrom?: string) {
  const { supabase } = await requireMember();
  let sq = supabase.from("koc_sessions").select("*").order("started_at", { ascending: false });
  if (sessionsFrom) sq = sq.gte("started_at", sessionsFrom);
  const [kocs, contracts, sessions, settings, unmapped] = await Promise.all([
    supabase.from("koc_kocs").select("*").order("name"),
    supabase.from("koc_contracts").select("*, koc_payments(*), koc_commitments(*)").order("start_date"),
    sq.limit(2000),
    supabase.from("koc_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("koc_tiktok_accounts").select("username", { count: "exact", head: true }).is("koc_id", null).eq("ignored", false),
  ]);
  return {
    supabase,
    kocs: (kocs.data ?? []) as Koc[],
    contracts: (contracts.data ?? []) as Contract[],
    sessions: (sessions.data ?? []) as Session[],
    settings: { ...DEFAULT_SETTINGS, ...(settings.data ?? {}) } as Settings,
    unmapped: unmapped.count ?? 0,
  };
}

export async function loadSamples() {
  const { supabase } = await requireMember();
  const { data } = await supabase.from("koc_samples").select("*").order("due_date", { nullsFirst: false });
  return (data ?? []) as Sample[];
}

export async function loadContent() {
  const { supabase } = await requireMember();
  const { data } = await supabase.from("koc_content").select("*").order("posted_at", { ascending: false });
  return (data ?? []) as ContentItem[];
}
