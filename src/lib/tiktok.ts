import "server-only";
import crypto from "node:crypto";

/**
 * TikTok Shop Partner API (Open API v2, versioned paths like /analytics/202509/...).
 * Docs: https://partner.tiktokshop.com/docv2/page/get-shop-live-performance-list-202509
 */
const API = process.env.TIKTOK_API_BASE ?? "https://open-api.tiktokglobalshop.com";
const AUTH = process.env.TIKTOK_AUTH_BASE ?? "https://auth.tiktok-shops.com";

function creds() {
  const key = process.env.TIKTOK_APP_KEY;
  const secret = process.env.TIKTOK_APP_SECRET;
  if (!key || !secret) throw new Error("Thiếu TIKTOK_APP_KEY / TIKTOK_APP_SECRET trong .env.local");
  return { key, secret };
}

export function tiktokConfigured() {
  return !!(process.env.TIKTOK_APP_KEY && process.env.TIKTOK_APP_SECRET);
}

/** Request signature: secret + path + sorted key/value pairs (+ body) + secret, HMAC-SHA256 with the secret. */
export function sign(path: string, query: Record<string, string>, body: string, secret: string): string {
  const pairs = Object.keys(query)
    .filter((k) => k !== "sign" && k !== "access_token")
    .sort()
    .map((k) => `${k}${query[k]}`)
    .join("");
  const base = `${secret}${path}${pairs}${body}${secret}`;
  return crypto.createHmac("sha256", secret).update(base).digest("hex");
}

interface Envelope<T> {
  code: number;
  message: string;
  request_id?: string;
  data: T;
}

export async function call<T>(
  path: string,
  opts: { accessToken: string; shopCipher?: string; query?: Record<string, string | number | undefined>; method?: "GET" | "POST"; body?: unknown },
): Promise<T> {
  const { key, secret } = creds();
  const query: Record<string, string> = { app_key: key, timestamp: String(Math.floor(Date.now() / 1000)) };
  if (opts.shopCipher) query.shop_cipher = opts.shopCipher;
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== "") query[k] = String(v);
  const body = opts.body ? JSON.stringify(opts.body) : "";
  // A token just issued or refreshed answers 105005 (no scope) for a few seconds before its scopes take effect
  // (seen 07/12: denied at issue, same token fine ~30 s later). Wait and retry, re-signing with a fresh timestamp.
  const waits = [0, 5, 10, 15, 20];
  let json: Envelope<T> | undefined;
  for (const w of waits) {
    if (w) await new Promise((r) => setTimeout(r, w * 1000));
    query.timestamp = String(Math.floor(Date.now() / 1000));
    delete query.sign;
    query.sign = sign(path, query, body, secret);
    const res = await fetch(`${API}${path}?${new URLSearchParams(query)}`, {
      method: opts.method ?? "GET",
      headers: { "content-type": "application/json", "x-tts-access-token": opts.accessToken },
      body: body || undefined,
      cache: "no-store",
    });
    json = (await res.json()) as Envelope<T>;
    if (json.code !== 105005) break;
  }
  if (json!.code !== 0) throw new Error(`TikTok ${path}: ${json!.code} ${json!.message} (${json!.request_id ?? "-"})`);
  return json!.data;
}

/** One signed GET that returns TikTok's raw answer instead of throwing, for diagnosis. Token goes in the header and/or the query. */
export async function rawGet(path: string, accessToken: string, tokenIn: "header" | "query" | "both" = "header") {
  const { key, secret } = creds();
  const query: Record<string, string> = { app_key: key, timestamp: String(Math.floor(Date.now() / 1000)) };
  if (tokenIn !== "header") query.access_token = accessToken;
  query.sign = sign(path, query, "", secret);
  const res = await fetch(`${API}${path}?${new URLSearchParams(query)}`, {
    headers: { "content-type": "application/json", ...(tokenIn !== "query" ? { "x-tts-access-token": accessToken } : {}) },
    cache: "no-store",
  });
  const text = await res.text();
  let json: Partial<Envelope<unknown>> = {};
  try {
    json = JSON.parse(text);
  } catch {}
  return { http: res.status, code: json.code, message: json.message ?? text.slice(0, 300), request_id: json.request_id, data: json.data };
}

export interface TokenData {
  access_token: string;
  access_token_expire_in: number; // unix seconds
  refresh_token: string;
  refresh_token_expire_in: number;
  seller_name?: string;
  seller_base_region?: string;
  granted_scopes?: string[];
  open_id?: string;
  user_type?: number; // 0 seller, 1 creator
}

async function tokenCall(params: Record<string, string>): Promise<TokenData> {
  const { key, secret } = creds();
  const q = new URLSearchParams({ app_key: key, app_secret: secret, ...params });
  const path = params.grant_type === "refresh_token" ? "/api/v2/token/refresh" : "/api/v2/token/get";
  const res = await fetch(`${AUTH}${path}?${q}`, { cache: "no-store" });
  const json = (await res.json()) as Envelope<TokenData>;
  if (json.code !== 0) throw new Error(`TikTok token: ${json.code} ${json.message}`);
  return json.data;
}

export const exchangeCode = (authCode: string) => tokenCall({ auth_code: authCode, grant_type: "authorized_code" });
export const refreshAccess = (refreshToken: string) => tokenCall({ refresh_token: refreshToken, grant_type: "refresh_token" });

export interface Shop {
  id: string;
  name: string;
  region: string;
  cipher: string;
  code?: string;
}

export async function authorizedShops(accessToken: string): Promise<Shop[]> {
  const data = await call<{ shops: Shop[] }>("/authorization/202309/shops", { accessToken });
  return data.shops ?? [];
}

export interface LiveSession {
  id: string;
  title?: string;
  username: string;
  start_time: string; // unix seconds as string
  end_time: string;
  sales_performance?: {
    gmv?: { amount: string; currency: string };
    products_added?: number;
    items_sold?: number;
    sku_orders?: number;
    customers?: number;
  };
  interaction_performance?: { viewers?: number; views?: number; pcu?: number; product_clicks?: number };
}

/** All LIVE sessions in [fromDate, toDate) (YYYY-MM-DD, shop time zone). */
export async function liveSessions(
  conn: { accessToken: string; shopCipher: string },
  fromDate: string,
  toDate: string,
): Promise<{ sessions: LiveSession[]; latest?: string }> {
  const out: LiveSession[] = [];
  let pageToken: string | undefined;
  let latest: string | undefined;
  for (let page = 0; page < 50; page++) {
    const data = await call<{ live_stream_sessions?: LiveSession[]; next_page_token?: string; latest_available_date?: string }>(
      "/analytics/202509/shop_lives/performance",
      {
        accessToken: conn.accessToken,
        shopCipher: conn.shopCipher,
        query: {
          start_date_ge: fromDate,
          end_date_lt: toDate,
          page_size: 100,
          currency: "LOCAL",
          account_type: process.env.TIKTOK_ACCOUNT_TYPE ?? "ALL",
          page_token: pageToken,
        },
      },
    );
    out.push(...(data.live_stream_sessions ?? []));
    latest = data.latest_available_date ?? latest;
    pageToken = data.next_page_token;
    if (!pageToken) break;
  }
  return { sessions: out, latest };
}
