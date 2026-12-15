import type { Commitment, Contract, Koc, Sample, Session, Settings } from "./types";
import { daysBetween, monthBounds, today, vnDate } from "./format";

export function liveMinutes(s: Session): number {
  return Math.max(0, (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) / 60000);
}

/**
 * Minutes with the shop's products in the cart.
 * TikTok Shop's API gives no pin duration for affiliate creators, so a whole API session counts
 * when products were added; minutes typed by hand always win.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function cartMinutes(s: Session, _st?: Settings): number {
  const live = liveMinutes(s);
  if (s.cart_minutes != null) return Math.min(s.cart_minutes, live);
  // Watched from the public channel: share of 5-minute checks that saw a shopping cart in the room.
  if (s.source === "watch" && (s.watch_checks ?? 0) > 0) return Math.round((live * (s.watch_cart_checks ?? 0)) / s.watch_checks!);
  return (s.products_added ?? 0) > 0 ? live : 0;
}

/** The contract of a KOC that covers the given month (latest start wins). */
export function contractForMonth(contracts: Contract[], ym: string): Contract | null {
  const { from, to } = monthBounds(ym);
  const hits = contracts
    .filter((c) => c.start_date < to && c.end_date >= from)
    .sort((a, b) => b.start_date.localeCompare(a.start_date));
  return hits[0] ?? null;
}

export function contractTotal(c: Contract): number {
  const vat = 1 + (Number(c.vat_pct) || 0) / 100;
  if (c.fee_type === "monthly") {
    const months = Math.max(1, Math.round(daysBetween(c.start_date, c.end_date) / 30.44));
    return Number(c.fee) * months * vat;
  }
  return Number(c.fee) * vat;
}

export function contractPaid(c: Contract): number {
  return (c.koc_payments ?? []).filter((p) => p.paid).reduce((t, p) => t + Number(p.amount), 0);
}

export function contractElapsed(c: Contract, on: string = today()): number {
  const total = daysBetween(c.start_date, c.end_date);
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, daysBetween(c.start_date, on) / total));
}

export interface KindProgress {
  kind: "live_exclusive" | "live_dealer";
  target: number;
  hoursPerSession: number | null;
  done: number;
}

export interface MonthStats {
  contract: Contract | null;
  liveMin: number;
  cartMin: number;
  units: number;          // sessions after same-day merge
  qualified: number;      // units that meet hours + cart ratio
  commitSessions: number;
  commitMin: number | null; // null when a live commitment has no hours per session
  kinds: KindProgress[];
  outside: Session[];     // counted sessions outside the contract dates
}

function kindOf(s: Session): "live_exclusive" | "live_dealer" {
  return s.session_type === "dealer" ? "live_dealer" : "live_exclusive";
}

export function monthStats(
  contracts: Contract[],
  sessions: Session[],
  st: Settings,
  ym: string,
): MonthStats {
  const { from, to } = monthBounds(ym);
  const contract = contractForMonth(contracts, ym);
  const commits: Commitment[] = (contract?.koc_commitments ?? []).filter(
    (c) => (c.kind === "live_exclusive" || c.kind === "live_dealer") && c.per === "month",
  );
  const merge = st.merge_same_day && commits.some((c) => c.allow_merge);

  const inMonth = sessions.filter((s) => {
    const d = vnDate(s.started_at);
    return s.counted && d >= from && d < to && liveMinutes(s) >= st.min_session_minutes;
  });
  const outside = contract
    ? inMonth.filter((s) => {
        const d = vnDate(s.started_at);
        return d < contract.start_date || d > contract.end_date;
      })
    : inMonth;
  const valid = st.exclude_outside_contract ? inMonth.filter((s) => !outside.includes(s)) : inMonth;

  // Units: one per session, or one per day and kind when hours may be merged.
  const units = new Map<string, { kind: "live_exclusive" | "live_dealer"; live: number; cart: number }>();
  valid.forEach((s, i) => {
    const key = merge ? `${vnDate(s.started_at)}|${kindOf(s)}` : String(i);
    const u = units.get(key) ?? { kind: kindOf(s), live: 0, cart: 0 };
    u.live += liveMinutes(s);
    u.cart += cartMinutes(s, st);
    units.set(key, u);
  });

  const kinds: KindProgress[] = (["live_exclusive", "live_dealer"] as const)
    .map((kind) => {
      const cs = commits.filter((c) => c.kind === kind);
      const target = cs.reduce((t, c) => t + Number(c.qty), 0);
      const hps = cs.find((c) => c.hours_per_session)?.hours_per_session ?? null;
      const done = [...units.values()].filter(
        (u) =>
          u.kind === kind &&
          u.live > 0 &&
          u.cart / u.live >= st.min_cart_ratio &&
          (hps == null || u.live >= Number(hps) * 60 * 0.95),
      ).length;
      return { kind, target, hoursPerSession: hps == null ? null : Number(hps), done };
    })
    .filter((k) => k.target > 0 || k.done > 0);

  let liveMin = 0;
  let cartMin = 0;
  units.forEach((u) => {
    liveMin += u.live;
    cartMin += u.cart;
  });
  const commitSessions = commits.reduce((t, c) => t + Number(c.qty), 0);
  const commitMin = commits.every((c) => c.hours_per_session != null)
    ? commits.reduce((t, c) => t + Number(c.qty) * Number(c.hours_per_session) * 60, 0)
    : null;

  return {
    contract,
    liveMin,
    cartMin,
    units: units.size,
    qualified: kinds.reduce((t, k) => t + k.done, 0),
    commitSessions,
    commitMin,
    kinds,
    outside,
  };
}

export type StatusTone = "ok" | "warn" | "bad" | "idle";

export function monthStatus(m: MonthStats, ym: string): { label: string; tone: StatusTone } {
  if (!m.contract) return { label: "Không có hợp đồng", tone: "idle" };
  if (m.contract.start_date > `${ym}-31`) return { label: "Chưa bắt đầu", tone: "idle" };
  if (m.commitSessions === 0) return { label: "Không cam kết live", tone: "idle" };
  if (m.qualified >= m.commitSessions) return { label: "Đạt", tone: "ok" };
  if (m.units === 0) return { label: "Chưa live", tone: "bad" };
  return { label: `Thiếu ${m.commitSessions - m.qualified} phiên`, tone: "warn" };
}

export interface Alert {
  tone: "bad" | "warn" | "info";
  title: string;
  body: string;
  href?: string;
}

export function buildAlerts(input: {
  kocs: Koc[];
  contracts: Contract[];
  sessions: Session[];
  samples: Sample[];
  unmapped: number;
  st: Settings;
  ym: string;
}): Alert[] {
  const { kocs, contracts, sessions, samples, unmapped, st, ym } = input;
  const out: Alert[] = [];
  const now = today();
  for (const k of kocs) {
    const cs = contracts.filter((c) => c.koc_id === k.id);
    for (const c of cs) {
      if (c.end_date < c.start_date) {
        out.push({ tone: "warn", title: `Ngày hợp đồng ${k.name} sai`, body: "Ngày kết thúc sớm hơn ngày bắt đầu.", href: `/kocs/${k.id}/edit` });
      }
      const left = daysBetween(now, c.end_date);
      if (left >= 0 && left <= 10) {
        out.push({ tone: "info", title: `Hợp đồng ${k.name} sắp hết hạn`, body: `Còn ${left} ngày (hết ${c.end_date.split("-").reverse().join("/")}).`, href: `/kocs/${k.id}` });
      }
    }
    const m = monthStats(cs, sessions.filter((s) => s.koc_id === k.id), st, ym);
    const status = monthStatus(m, ym);
    if (status.tone === "bad" || status.tone === "warn") {
      out.push({
        tone: status.tone === "bad" ? "bad" : "warn",
        title: `${k.name}: ${status.label.toLowerCase()} trong tháng`,
        body: `Cam kết ${m.commitSessions} phiên, đã đạt ${m.qualified}.`,
        href: `/kocs/${k.id}`,
      });
    }
    if (m.outside.length) {
      out.push({ tone: "info", title: `${k.name} có ${m.outside.length} phiên ngoài thời hạn hợp đồng`, body: "Vào Phiên live để quyết định có tính hay không.", href: "/sessions" });
    }
  }
  const dueSoon = samples.filter((s) => s.must_return && !s.returned_at && s.due_date && daysBetween(now, s.due_date) <= 14);
  const byKoc = new Map<string, Sample[]>();
  dueSoon.forEach((s) => byKoc.set(s.koc_id, [...(byKoc.get(s.koc_id) ?? []), s]));
  byKoc.forEach((list, kocId) => {
    const name = kocs.find((k) => k.id === kocId)?.name ?? "KOC";
    out.push({ tone: "info", title: `Mẫu của ${name} cần thu về`, body: `${list.length} loại, hạn ${list[0].due_date!.split("-").reverse().join("/")}.`, href: "/samples" });
  });
  if (unmapped) {
    out.push({ tone: "warn", title: `${unmapped} tài khoản TikTok chưa gán KOC`, body: "Gán ở trang Kết nối TikTok Shop để tính giờ.", href: "/connect" });
  }
  const order = { bad: 0, warn: 1, info: 2 };
  return out.sort((a, b) => order[a.tone] - order[b.tone]);
}
