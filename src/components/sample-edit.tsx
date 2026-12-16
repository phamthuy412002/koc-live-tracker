"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";
import { addSample, deleteSample, deleteSampleBatch, updateSample, updateSampleBatch } from "@/app/(app)/actions";
import { fmtVnd } from "@/lib/format";
import { CATALOG, catalogPrice, sampleCost } from "@/lib/samples";
import type { Koc, Sample } from "@/lib/types";

/** Price-list options; a name from before the list (not in it) stays selectable so old lines still show. */
export function ProductOptions({ current }: { current?: string }) {
  return (
    <>
      {current && catalogPrice(current) == null && <option value={current}>{current} (ngoài bảng giá)</option>}
      {CATALOG.map((c) => (
        <option key={c.code} value={c.name}>{c.code} · {c.name} · {fmtVnd(c.price)} đ</option>
      ))}
    </>
  );
}

const fail = (err: unknown) => alert((err as Error).message);

/** Admins: one sample line, edited in place and saved when a field loses focus. */
export function SampleRow({ s, returnCell }: { s: Sample; returnCell?: ReactNode }) {
  const [v, setV] = useState({ name: s.name, qty: String(s.qty), discount_pct: s.discount_pct ? String(s.discount_pct) : "" });
  const [pending, start] = useTransition();
  const saved = { name: s.name, qty: String(s.qty), discount_pct: s.discount_pct ? String(s.discount_pct) : "" };
  // Price follows the product from the price list; old lines outside the list keep what they had.
  const unit = catalogPrice(v.name) ?? s.unit_price;
  const save = (patch: Partial<typeof v>) => start(() => updateSample(s.id, patch).catch(fail));
  const blur = (k: keyof typeof v) => () => {
    if (v[k] !== saved[k]) save({ [k]: v[k] });
  };
  const cost = sampleCost({ qty: Number(v.qty) || 0, unit_price: unit, discount_pct: Number(v.discount_pct) || 0 });

  return (
    <tr className="border-t border-[#eeeeea]" aria-busy={pending}>
      <td className="py-1.5 pr-2">
        <select
          aria-label="Sản phẩm"
          className="field min-w-56"
          value={v.name}
          onChange={(e) => {
            const name = e.target.value;
            setV({ ...v, name });
            save({ name });
          }}
        >
          <ProductOptions current={s.name} />
        </select>
      </td>
      <td className="px-2"><input aria-label="Số lượng gửi" inputMode="decimal" className="field w-20" value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value })} onBlur={blur("qty")} /></td>
      <td className="whitespace-nowrap px-2">{unit == null ? <span className="text-muted">Chọn sản phẩm</span> : `${fmtVnd(unit)} đ`}</td>
      <td className="px-2"><input aria-label="Chiết khấu %" inputMode="decimal" className="field w-20" placeholder="0" value={v.discount_pct} onChange={(e) => setV({ ...v, discount_pct: e.target.value })} onBlur={blur("discount_pct")} /></td>
      <td className="whitespace-nowrap px-2 text-right font-medium">{unit == null ? "—" : fmtVnd(cost)}</td>
      {returnCell !== undefined && <td className="px-2.5">{returnCell}</td>}
      <td className="w-11">
        <button
          type="button"
          aria-label={`Xoá ${s.name}`}
          className="h-10 w-10 cursor-pointer text-lg text-muted disabled:opacity-50"
          disabled={pending}
          onClick={() => {
            if (window.confirm(`Xoá "${s.name}" khỏi đợt này?`)) start(() => deleteSample(s.id).catch(fail));
          }}
        >
          ×
        </button>
      </td>
    </tr>
  );
}

/** Admins: add a line to an existing batch (group given) or start a new batch (KOC list given). */
export function AddSampleForm({ group, kocs }: { group?: Pick<Sample, "koc_id" | "batch" | "must_return" | "due_date">; kocs?: Pick<Koc, "id" | "name">[] }) {
  const [unit, setUnit] = useState<number | null>(null);
  // React resets the form fields after the action runs.
  const [error, action, pending] = useActionState(async (prev: string | null, form: FormData) => {
    const r = await addSample(prev, form);
    if (!r) setUnit(null);
    return r;
  }, null);
  return (
    <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
      {group ? (
        <>
          <input type="hidden" name="koc_id" defaultValue={group.koc_id} />
          <input type="hidden" name="batch" defaultValue={group.batch ?? ""} />
          <input type="hidden" name="must_return" defaultValue={group.must_return ? "1" : "0"} />
          <input type="hidden" name="due_date" defaultValue={group.due_date ?? ""} />
        </>
      ) : (
        <>
          <label className="label w-48">
            KOC
            <select name="koc_id" className="field" required defaultValue="">
              <option value="" disabled>Chọn KOC</option>
              {kocs?.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
          </label>
          <label className="label w-40">Đợt<input name="batch" className="field" placeholder="Đợt 1" /></label>
          <label className="label w-40">Hạn thu về<input name="due_date" type="date" className="field" /></label>
          <label className="flex min-h-10 items-center gap-2 text-[13px] font-medium"><input type="checkbox" name="must_return" defaultChecked className="h-5 w-5" />Phải thu về</label>
        </>
      )}
      <label className="label min-w-56 flex-[1_1_240px]">
        Sản phẩm
        <select name="name" className="field" required defaultValue="" onChange={(e) => setUnit(catalogPrice(e.target.value))}>
          <option value="" disabled>Chọn sản phẩm mẫu</option>
          <ProductOptions />
        </select>
      </label>
      <label className="label w-20">SL<input name="qty" inputMode="decimal" className="field" defaultValue="1" required /></label>
      <div className="label w-32">
        Đơn giá
        <output className="flex min-h-10 items-center font-semibold" aria-live="polite">{unit == null ? <span className="font-normal text-muted">Theo bảng giá</span> : `${fmtVnd(unit)} đ`}</output>
      </div>
      <label className="label w-20">CK %<input name="discount_pct" inputMode="decimal" className="field" placeholder="0" /></label>
      <button className={group ? "btn min-h-10 border-dashed text-[13px]" : "btn-primary"} disabled={pending}>
        {pending ? "Đang thêm…" : group ? "+ Thêm sản phẩm" : "Thêm đợt"}
      </button>
      {error && <p role="alert" className="w-full text-[13px] text-[#b91c1c]">{error}</p>}
    </form>
  );
}

export function DeleteBatch({ kocId, batch, label }: { kocId: string; batch: string | null; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="min-h-9 cursor-pointer px-2 text-[13px] font-medium text-[#b91c1c] disabled:opacity-50"
      disabled={pending}
      onClick={() => {
        if (window.confirm(`Xoá cả đợt "${label}"? Mọi sản phẩm mẫu trong đợt sẽ bị xoá và không khôi phục được.`)) {
          start(() => deleteSampleBatch(kocId, batch).catch(fail));
        }
      }}
    >
      Xoá đợt
    </button>
  );
}

/** Admins: whether the batch must come back, and by when. Saved as soon as it changes. */
export function BatchDue({ kocId, batch, mustReturn, dueDate }: { kocId: string; batch: string | null; mustReturn: boolean; dueDate: string | null }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3" aria-busy={pending}>
      <label className="flex min-h-9 items-center gap-2 text-[13px] font-medium text-ink">
        <input type="checkbox" className="h-5 w-5" defaultChecked={mustReturn} onChange={(e) => start(() => updateSampleBatch(kocId, batch, { must_return: e.target.checked }).catch(fail))} />
        Phải thu về
      </label>
      {mustReturn && (
        <label className="flex items-center gap-2 text-[13px] font-medium text-ink">
          Hạn thu về
          <input type="date" className="field min-h-9 w-40" defaultValue={dueDate ?? ""} onChange={(e) => start(() => updateSampleBatch(kocId, batch, { due_date: e.target.value || null }).catch(fail))} />
        </label>
      )}
    </div>
  );
}
