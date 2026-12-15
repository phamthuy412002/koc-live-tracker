import "server-only";
import { createAdminClient } from "./supabase/admin";
import { checkLive, mentionsA2, roomHasCart } from "./live";

/**
 * Every 5 minutes: for each KOC with a TikTok ID, check the public channel. A live room becomes a
 * session (tiktok_live_id = room id, started_at = TikTok's start time) whose ended_at moves forward
 * while it stays live, so hours are right to within one check.
 * a2 or not: the public channel does not show which brand is in the cart, so a session counts toward a2
 * only when its title/hashtags name a2; others are kept but not counted, for a person to review.
 * Cart time: each check asks whether the room has a shopping cart; cart minutes = live minutes × share
 * of checks with a cart (brand unknown). TikTok Shop data or minutes entered by hand take over when present.
 */
export async function watchLives(): Promise<string> {
  const db = createAdminClient();
  const { data: kocs, error } = await db
    .from("koc_kocs")
    .select("id, name, tiktok_handle, koc_contracts(koc_commitments(kind))")
    .not("tiktok_handle", "is", null);
  if (error) throw new Error(error.message);

  const now = new Date().toISOString();
  const checks = await Promise.all((kocs ?? []).map(async (k) => ({ k, s: await checkLive(k.tiktok_handle as string, true) })));
  const liveRooms = new Set<string>();
  const notes: string[] = [];

  for (const { k, s } of checks) {
    if (!s.live || !s.roomId) {
      if (s.error && s.error !== "not_found") notes.push(`${k.name}: chưa kiểm tra được`);
      continue;
    }
    liveRooms.add(s.roomId);
    const hasCart = await roomHasCart(s.roomId);
    const isA2 = mentionsA2(s.title);
    const { data: row } = await db
      .from("koc_sessions")
      .select("id, viewers, source, live_now, brand_match, note, watch_checks, watch_cart_checks")
      .eq("tiktok_live_id", s.roomId)
      .maybeSingle();
    if (row) {
      const patch: Record<string, unknown> = { live_now: true, viewers: Math.max(row.viewers ?? 0, s.viewers ?? 0) || null };
      if (row.source === "watch" || row.live_now) {
        patch.ended_at = now;
        if (hasCart !== undefined) {
          patch.watch_checks = (row.watch_checks ?? 0) + 1;
          patch.watch_cart_checks = (row.watch_cart_checks ?? 0) + (hasCart ? 1 : 0);
        }
        // The title can change mid-live: the first time it names a2, the session starts counting.
        if (isA2 && row.brand_match !== "a2_title") {
          patch.brand_match = "a2_title";
          patch.counted = true;
          patch.note = s.title || row.note;
        }
      }
      await db.from("koc_sessions").update(patch).eq("id", row.id);
    } else {
      const kinds = ((k.koc_contracts ?? []) as { koc_commitments: { kind: string }[] }[]).flatMap((c) => c.koc_commitments.map((x) => x.kind));
      const type = kinds.includes("live_exclusive") ? "exclusive" : kinds.includes("live_dealer") ? "dealer" : "unknown";
      await db.from("koc_sessions").insert({
        koc_id: k.id,
        username: k.tiktok_handle,
        tiktok_live_id: s.roomId,
        started_at: s.startedAt ? new Date(s.startedAt * 1000).toISOString() : now,
        ended_at: now,
        viewers: s.viewers ?? null,
        session_type: type,
        source: "watch",
        live_now: true,
        brand_match: isA2 ? "a2_title" : "none",
        counted: isA2,
        watch_checks: hasCart === undefined ? 0 : 1,
        watch_cart_checks: hasCart ? 1 : 0,
        note: isA2 ? s.title || null : `${s.title ? `"${s.title}" · ` : ""}Tiêu đề không nhắc a2, chưa tính. Xem lại phiên này.`,
      });
      notes.push(`${k.name} bắt đầu live${isA2 ? " (a2)" : " (chưa rõ a2)"}`);
    }
  }

  // Rooms that were live at the last check and are not now: the session ends at its last sighting.
  const { data: open } = await db.from("koc_sessions").select("id, tiktok_live_id").eq("live_now", true);
  const ended = (open ?? []).filter((r) => !liveRooms.has(r.tiktok_live_id ?? ""));
  if (ended.length) {
    await db.from("koc_sessions").update({ live_now: false }).in("id", ended.map((r) => r.id));
    notes.push(`${ended.length} phiên kết thúc`);
  }
  return `${checks.length} kênh, ${liveRooms.size} đang live${notes.length ? `; ${notes.join(", ")}` : ""}.`;
}
