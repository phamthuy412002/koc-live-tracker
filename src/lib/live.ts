import "server-only";

/**
 * Live status from TikTok's public web endpoint (the one tiktok.com/@user/live uses). Not an official API:
 * no login, no history, just "is this channel live right now". status 2 = live, 4 = ended.
 */
export type LiveStatus = {
  handle: string;
  live: boolean;
  roomId?: string;
  hasCart?: boolean; // room has a shopping cart (any brand); only checked when live
  nickname?: string;
  avatar?: string;
  title?: string;
  startedAt?: number; // unix seconds
  viewers?: number;
  error?: "not_found" | "blocked" | "failed";
};

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

type RoomReply = {
  statusCode: number;
  message?: string;
  data?: {
    user?: { nickname?: string; avatarThumb?: string; avatarMedium?: string; status?: number; roomId?: string };
    liveRoom?: { title?: string; startTime?: number; status?: number; liveRoomStats?: { userCount?: number } };
  } | null;
};

/** fresh: skip the 60 s cache (the recorder needs the current state). */
export async function checkLive(handle: string, fresh = false): Promise<LiveStatus> {
  const url =
    "https://www.tiktok.com/api-live/user/room/?aid=1988&app_name=tiktok_web&device_platform=web_pc&app_language=vi-VN&sourceType=54&uniqueId=" +
    encodeURIComponent(handle);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8", Referer: "https://www.tiktok.com/" },
      ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: 60 } }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return { handle, live: false, error: "blocked" };
    const j = (await res.json()) as RoomReply;
    if (j.statusCode === 19881007) return { handle, live: false, error: "not_found" };
    if (j.statusCode !== 0 || !j.data) return { handle, live: false, error: "failed" };
    const { user, liveRoom } = j.data;
    const live = (liveRoom?.status ?? user?.status) === 2;
    return {
      handle,
      live,
      roomId: live && user?.roomId && user.roomId !== "0" ? user.roomId : undefined,
      nickname: user?.nickname,
      avatar: user?.avatarThumb ?? user?.avatarMedium,
      title: live ? liveRoom?.title : undefined,
      startedAt: live ? liveRoom?.startTime : undefined,
      viewers: live ? liveRoom?.liveRoomStats?.userCount : undefined,
    };
  } catch {
    return { handle, live: false, error: "failed" };
  }
}

/** Current time in unix seconds (kept out of render code). */
export function nowSec() {
  return Math.floor(Date.now() / 1000);
}

/** a2 named in the live title or hashtags ("a2", "#a2", "a2milk", "thea2milk"). */
export function mentionsA2(text: string | null | undefined) {
  return /(^|[^a-z0-9])a2([^a-z0-9]|$)|a2milk/i.test(text ?? "");
}

/** Whether a live room currently shows a shopping cart, from the public room info (brand is not public). */
export async function roomHasCart(roomId: string): Promise<boolean | undefined> {
  try {
    const res = await fetch(
      `https://webcast.tiktok.com/webcast/room/info/?aid=1988&app_name=tiktok_web&device_platform=web_pc&room_id=${encodeURIComponent(roomId)}`,
      { headers: { "User-Agent": UA, Referer: "https://www.tiktok.com/" }, cache: "no-store", signal: AbortSignal.timeout(6000) },
    );
    const j = (await res.json()) as { status_code?: number; data?: { has_commerce_goods?: boolean } };
    return j.status_code === 0 ? !!j.data?.has_commerce_goods : undefined;
  } catch {
    return undefined;
  }
}
