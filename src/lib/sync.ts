import "server-only";
import { createAdminClient } from "./supabase/admin";
import { liveSessions, refreshAccess } from "./tiktok";
import { normHandle, vnDate } from "./format";

interface Conn {
  shop_id: string;
  shop_name: string | null;
  shop_cipher: string;
  access_token: string;
  access_expires_at: string | null;
  refresh_token: string;
}

/** Pulls the last `days` days of LIVE sessions from every connected shop into koc_sessions. */
export async function syncTikTok(days = 7, range?: { from: string; to: string }): Promise<string> {
  const db = createAdminClient();
  const { data: conns, error } = await db.from("koc_shop_connections").select("*");
  if (error) throw error;
  const ready = (conns ?? []).filter((c) => c.shop_cipher);
  if (!ready.length) return "Chưa có shop nào được cấp quyền.";

  const messages: string[] = [];
  for (const c of ready as Conn[]) {
    try {
      let token = c.access_token;
      if (!c.access_expires_at || new Date(c.access_expires_at).getTime() - Date.now() < 86400000) {
        const t = await refreshAccess(c.refresh_token);
        token = t.access_token;
        await db
          .from("koc_shop_connections")
          .update({
            access_token: t.access_token,
            access_expires_at: new Date(t.access_token_expire_in * 1000).toISOString(),
            refresh_token: t.refresh_token,
            refresh_expires_at: new Date(t.refresh_token_expire_in * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("shop_id", c.shop_id);
      }

      // A fixed range (backfill) or the last `days` days; `to` is exclusive.
      const to = range?.to ?? vnDate(new Date());
      const from = range?.from ?? vnDate(new Date(Date.now() - days * 86400000));
      const { sessions, latest } = await liveSessions({ accessToken: token, shopCipher: c.shop_cipher }, from, to);

      // Map usernames to KOCs: existing mapping first, then the KOC's TikTok handle.
      const usernames = [...new Set(sessions.map((s) => normHandle(s.username)).filter(Boolean))] as string[];
      const [{ data: accounts }, { data: kocs }] = await Promise.all([
        db.from("koc_tiktok_accounts").select("username, koc_id, ignored").in("username", usernames.length ? usernames : ["-"]),
        db.from("koc_kocs").select("id, tiktok_handle, koc_contracts(koc_commitments(kind))"),
      ]);
      const byHandle = new Map((kocs ?? []).filter((k) => k.tiktok_handle).map((k) => [k.tiktok_handle as string, k.id as string]));
      const known = new Map((accounts ?? []).map((a) => [a.username as string, a]));
      const newAccounts = usernames.filter((u) => !known.has(u)).map((u) => ({ username: u, koc_id: byHandle.get(u) ?? null }));
      if (newAccounts.length) await db.from("koc_tiktok_accounts").insert(newAccounts);
      if (usernames.length) await db.from("koc_tiktok_accounts").update({ last_seen_at: new Date().toISOString() }).in("username", usernames);
      const kocFor = (u: string) => {
        const a = known.get(u);
        if (a) return a.ignored ? null : (a.koc_id as string | null);
        return byHandle.get(u) ?? null;
      };
      const dealerOnly = new Set(
        (kocs ?? [])
          .filter((k) => {
            const kinds = (k.koc_contracts ?? []).flatMap((ct: { koc_commitments: { kind: string }[] }) => ct.koc_commitments.map((x) => x.kind));
            return kinds.includes("live_dealer") && !kinds.includes("live_exclusive");
          })
          .map((k) => k.id as string),
      );

      const ids = sessions.map((s) => s.id);
      const { data: existing } = await db
        .from("koc_sessions")
        .select("tiktok_live_id, started_at, ended_at, source")
        .in("tiktok_live_id", ids.length ? ids : ["-"]);
      const have = new Map((existing ?? []).map((e) => [e.tiktok_live_id as string, e]));
      const nowIso = new Date().toISOString();
      let added = 0;
      for (const s of sessions) {
        const username = normHandle(s.username) ?? s.username;
        const kocId = kocFor(username);
        const prev = have.get(s.id);
        const startedAt = new Date(Number(s.start_time) * 1000).toISOString();
        // end_time "0" = still live when TikTok compiled the data: keep the end the live watcher has, else now.
        const ongoing = !Number(s.end_time);
        const prevEnd = prev?.ended_at && prev.ended_at > startedAt ? (prev.ended_at as string) : null;
        const base = {
          username,
          started_at: startedAt,
          ended_at: ongoing ? (prevEnd ?? nowIso) : new Date(Number(s.end_time) * 1000).toISOString(),
          products_added: s.sales_performance?.products_added ?? null,
          gmv: s.sales_performance?.gmv ? Number(s.sales_performance.gmv.amount) : null,
          currency: s.sales_performance?.gmv?.currency ?? null,
          viewers: s.interaction_performance?.viewers ?? null,
          raw: s,
        };
        if (prev) {
          // A session still live stays with the watcher (it moves ended_at every 5 minutes); the next sync closes it.
          const patch = ongoing ? { ...base, live_now: true } : { ...base, source: "api", live_now: false };
          await db.from("koc_sessions").update(patch).eq("tiktok_live_id", s.id);
        } else {
          added++;
          await db.from("koc_sessions").insert({
            ...base,
            tiktok_live_id: s.id,
            koc_id: kocId,
            source: "api",
            live_now: ongoing,
            session_type: kocId ? (dealerOnly.has(kocId) ? "dealer" : "exclusive") : "unknown",
          });
        }
      }
      const unmapped = usernames.filter((u) => !kocFor(u)).length;
      const msg = `${c.shop_name ?? c.shop_id}: ${from} → ${to}, ${sessions.length} phiên (${added} mới), ${unmapped} tài khoản chưa gán${latest ? `, dữ liệu có đến ${latest}` : ""}.`;
      await db.from("koc_sync_logs").insert({ ok: true, message: msg });
      messages.push(msg);
    } catch (e) {
      const msg = `${c.shop_name ?? c.shop_id}: lỗi ${(e as Error).message}`;
      await db.from("koc_sync_logs").insert({ ok: false, message: msg });
      messages.push(msg);
    }
  }
  return messages.join(" ");
}
