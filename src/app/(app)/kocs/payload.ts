import type { KocPayload } from "../actions";
import type { Contract, Koc, Sample } from "@/lib/types";

export function emptyPayload(): KocPayload {
  return {
    koc: { name: "", tiktok_handle: "", kind: "KOC", owner: "", phone: "", drive_url: "", notes: "" },
    contract: { start_date: "", end_date: "", fee_type: "total", fee: "", vat_pct: "8", coms_pct: "", ads_pct: "" },
    payments: [],
    commitments: [],
    samples: [],
  };
}

export function toPayload(k: Koc, c: Contract | null, samples: Sample[]): KocPayload {
  const s = (v: unknown) => (v == null ? "" : String(v));
  return {
    koc: { id: k.id, name: k.name, tiktok_handle: k.tiktok_handle ? `@${k.tiktok_handle}` : "", kind: k.kind, owner: s(k.owner), phone: s(k.phone), drive_url: s(k.drive_url), notes: s(k.notes) },
    contract: c
      ? { id: c.id, start_date: c.start_date, end_date: c.end_date, fee_type: c.fee_type, fee: Number(c.fee).toLocaleString("vi-VN"), vat_pct: s(c.vat_pct), coms_pct: s(c.coms_pct), ads_pct: s(c.ads_pct) }
      : emptyPayload().contract,
    payments: (c?.koc_payments ?? []).map((p) => ({ label: s(p.label), pay_date: s(p.pay_date), amount: Number(p.amount).toLocaleString("vi-VN"), paid: p.paid })),
    commitments: (c?.koc_commitments ?? []).map((x) => ({
      kind: x.kind, qty: s(x.qty), per: x.per, hours_per_session: s(x.hours_per_session), slot: s(x.slot), days_off: s(x.days_off), allow_merge: x.allow_merge, note: s(x.note),
    })),
    samples: samples.map((x) => ({ id: x.id, batch: s(x.batch), name: x.name, qty: s(x.qty), must_return: x.must_return, due_date: s(x.due_date) })),
  };
}
