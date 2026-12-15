const VN_OFFSET_MS = 7 * 3600 * 1000;

/** Calendar date (YYYY-MM-DD) in Vietnam time. */
export function vnDate(ts: string | Date): string {
  return new Date(new Date(ts).getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function vnTime(ts: string | Date): string {
  return new Date(new Date(ts).getTime() + VN_OFFSET_MS).toISOString().slice(11, 16);
}

export function today(): string {
  return vnDate(new Date());
}

/** "YYYY-MM" of a date string, or of today. */
export function monthOf(d: string = today()): string {
  return d.slice(0, 7);
}

export function monthBounds(ym: string): { from: string; to: string } {
  const [y, m] = ym.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return { from: `${ym}-01`, to: `${next}-01` };
}

export function fmtDate(d: string | null | undefined): string {
  if (!d) return "—";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
}

export function fmtMonth(ym: string): string {
  const [y, m] = ym.split("-");
  return `${m}/${y}`;
}

/** 194 → "3,2h" */
export function fmtH(min: number): string {
  if (!min) return "0h";
  return `${(min / 60).toFixed(1).replace(".", ",").replace(",0", "")}h`;
}

/** 194 → "3h 14p" */
export function fmtHM(min: number): string {
  const m = Math.round(min);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}p`;
}

export function fmtVnd(n: number | null | undefined): string {
  if (n == null) return "—";
  return Math.round(n).toLocaleString("vi-VN");
}

export function pct(part: number, whole: number): string {
  if (!whole) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
}

/** "@Name", "name" or a channel link (tiktok.com/@name/live?lang=vi) → "name". */
export function normHandle(h: string | null | undefined): string | null {
  let v = (h ?? "").trim();
  const fromUrl = v.match(/tiktok\.com\/@([^/?#\s]+)/i);
  if (fromUrl) v = fromUrl[1]!;
  v = v.replace(/^@/, "").toLowerCase();
  return /^[a-z0-9._]{2,24}$/.test(v) ? v : null;
}
