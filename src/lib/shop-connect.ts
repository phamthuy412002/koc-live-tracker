import "server-only";
import { createAdminClient } from "./supabase/admin";
import { authorizedShops, rawGet, refreshAccess, type TokenData } from "./tiktok";

/** Row that keeps a token whose shop list could not be read yet, so it can be retried without a new authorization. */
export const PENDING = "pending";

const iso = (unixSec: number) => new Date(unixSec * 1000).toISOString();
const who = (t: TokenData) =>
  `tài khoản ${t.seller_name ?? "?"} (${t.seller_base_region ?? "?"}, ${t.user_type === 1 ? "creator" : t.user_type === 0 ? "seller" : `loại ${t.user_type ?? "?"}`})` +
  `, quyền: ${t.granted_scopes?.join(", ") || "TikTok không trả danh sách"}`;

/** Reads the authorized shops with this token and stores one connection per shop. Returns a message for the page. */
export async function connectWithToken(t: TokenData): Promise<{ ok: boolean; message: string }> {
  const db = createAdminClient();
  const tokens = {
    access_token: t.access_token,
    access_expires_at: iso(t.access_token_expire_in),
    refresh_token: t.refresh_token,
    refresh_expires_at: iso(t.refresh_token_expire_in),
    updated_at: new Date().toISOString(),
  };
  try {
    const shops = await authorizedShops(t.access_token);
    for (const s of shops) {
      await db.from("koc_shop_connections").upsert({ shop_id: s.id, shop_name: s.name, shop_cipher: s.cipher, region: s.region, ...tokens }, { onConflict: "shop_id" });
    }
    if (shops.length) await db.from("koc_shop_connections").delete().eq("shop_id", PENDING);
    const message = `Đã kết nối ${shops.length} shop: ${shops.map((s) => `${s.name} (${s.region})`).join(", ") || "không có shop nào"}. ${who(t)}.`;
    await db.from("koc_sync_logs").insert({ ok: shops.length > 0, message });
    return { ok: shops.length > 0, message };
  } catch (e) {
    await db
      .from("koc_shop_connections")
      .upsert({ shop_id: PENDING, shop_name: t.seller_name ?? null, shop_cipher: "", region: t.seller_base_region ?? null, ...tokens }, { onConflict: "shop_id" });
    const message = `Có token nhưng chưa đọc được shop. TikTok trả: ${(e as Error).message}. ${who(t)}.`;
    await db.from("koc_sync_logs").insert({ ok: false, message });
    return { ok: false, message };
  }
}

/** Retries the shop list with the kept token, refreshing it first (a refreshed token carries the app's current scopes). */
export async function retryPending(): Promise<{ ok: boolean; message: string }> {
  const db = createAdminClient();
  const { data: row } = await db.from("koc_shop_connections").select("*").eq("shop_id", PENDING).maybeSingle();
  if (!row) return { ok: false, message: "Không có token nào đang chờ. Bấm Cấp quyền shop." };
  // The kept token first (its scopes are in effect by now); refresh only if it has expired.
  const expired = !row.access_expires_at || new Date(row.access_expires_at as string).getTime() < Date.now() + 60000;
  if (!expired) {
    return connectWithToken({
      access_token: row.access_token as string,
      access_token_expire_in: Math.floor(new Date(row.access_expires_at as string).getTime() / 1000),
      refresh_token: row.refresh_token as string,
      refresh_token_expire_in: Math.floor(new Date(row.refresh_expires_at as string).getTime() / 1000),
      seller_name: (row.shop_name as string) ?? undefined,
      seller_base_region: (row.region as string) ?? undefined,
    });
  }
  return connectWithToken(await refreshAccess(row.refresh_token as string));
}

/**
 * Diagnosis with the kept token: what TikTok says about the token and the raw answer of Get Authorized Shops,
 * with the token sent in the header, in the query, and after a refresh. Never returns tokens.
 */
export async function diagnosePending() {
  const db = createAdminClient();
  const { data: row } = await db.from("koc_shop_connections").select("*").eq("shop_id", PENDING).maybeSingle();
  if (!row) return { ok: false, message: "Không có token nào đang chờ. Cần cấp quyền shop lại một lần." };
  const path = "/authorization/202309/shops";
  const kept = {
    header: await rawGet(path, row.access_token as string, "header"),
    query: await rawGet(path, row.access_token as string, "query"),
  };
  const t = await refreshAccess(row.refresh_token as string);
  await db
    .from("koc_shop_connections")
    .update({ access_token: t.access_token, access_expires_at: iso(t.access_token_expire_in), refresh_token: t.refresh_token, refresh_expires_at: iso(t.refresh_token_expire_in), updated_at: new Date().toISOString() })
    .eq("shop_id", PENDING);
  const refreshed = await rawGet(path, t.access_token, "header");
  return {
    ok: refreshed.code === 0,
    app_key: process.env.TIKTOK_APP_KEY,
    api_base: process.env.TIKTOK_API_BASE ?? "https://open-api.tiktokglobalshop.com",
    token: { seller_name: t.seller_name, seller_base_region: t.seller_base_region, user_type: t.user_type, open_id: t.open_id, granted_scopes: t.granted_scopes },
    shops_with_kept_token: kept,
    shops_after_refresh: refreshed,
  };
}
