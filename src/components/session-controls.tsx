"use client";

import { useActionState, useRef, useTransition } from "react";
import { addManualSession, deleteManualSession, updateSession } from "@/app/(app)/actions";
import { SESSION_LABEL, type SessionType } from "@/lib/types";

export function SessionTypeSelect({ id, value }: { id: string; value: SessionType }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Loại phiên"
      className="field min-w-36"
      defaultValue={value}
      aria-busy={pending}
      onChange={(e) => start(() => updateSession(id, { session_type: e.target.value as SessionType }))}
    >
      {(Object.keys(SESSION_LABEL) as SessionType[]).map((k) => <option key={k} value={k}>{SESSION_LABEL[k]}</option>)}
    </select>
  );
}

export function CountedToggle({ id, value }: { id: string; value: boolean }) {
  const [pending, start] = useTransition();
  return (
    <label className="flex items-center gap-1.5">
      <input type="checkbox" className="h-5 w-5" defaultChecked={value} aria-busy={pending} onChange={(e) => start(() => updateSession(id, { counted: e.target.checked }))} />
      Tính
    </label>
  );
}

export function CartMinutesInput({ id, value }: { id: string; value: number | null }) {
  const [pending, start] = useTransition();
  return (
    <input
      aria-label="Số phút gắn giỏ nhập tay"
      className="field w-20"
      inputMode="numeric"
      placeholder="phút"
      defaultValue={value ?? ""}
      aria-busy={pending}
      onBlur={(e) => {
        const v = e.target.value.trim();
        const next = v === "" ? null : Math.round(Number(v));
        // Leaving the box without a change saves nothing (each save re-renders the page).
        if (next === value || (next !== null && !Number.isFinite(next))) return;
        start(() => updateSession(id, { cart_minutes: next }));
      }}
    />
  );
}

export function DeleteSession({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="min-h-8 cursor-pointer text-xs text-[#b91c1c]" disabled={pending} onClick={() => confirmDelete() && start(() => deleteManualSession(id))}>
      Xoá
    </button>
  );
}
function confirmDelete() {
  return window.confirm("Xoá phiên này?");
}

export function ManualSessionForm({ kocs, defaultKoc }: { kocs: { id: string; name: string }[]; defaultKoc?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [msg, action, pending] = useActionState(async (prev: string | null, fd: FormData) => {
    const r = await addManualSession(prev, fd);
    if (r === "ok") ref.current?.reset();
    return r;
  }, null);
  return (
    <form ref={ref} action={action} id="manual" className="card flex flex-[1_1_300px] flex-col gap-3.5 self-start px-5 py-4">
      <h2 className="text-[15px] font-semibold">Nhập phiên thủ công</h2>
      <p className="text-xs leading-relaxed text-muted">Dùng khi TikTok Shop không có phiên này (live chưa gắn sản phẩm của shop, live của đại lý) hoặc khi cần số phút gắn giỏ chính xác.</p>
      <label className="label">KOC
        <select name="koc_id" className="field" defaultValue={defaultKoc} required>
          {kocs.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
      </label>
      <label className="label">Loại phiên
        <select name="session_type" className="field" defaultValue="exclusive">
          {(Object.keys(SESSION_LABEL) as SessionType[]).map((k) => <option key={k} value={k}>{SESSION_LABEL[k]}</option>)}
        </select>
      </label>
      <label className="label">Ngày<input name="date" type="date" className="field" required /></label>
      <div className="grid grid-cols-2 gap-2.5">
        <label className="label">Bắt đầu<input name="start" type="time" className="field" required /></label>
        <label className="label">Kết thúc<input name="end" type="time" className="field" required /></label>
      </div>
      <label className="label">Số phút có gắn giỏ<input name="cart_minutes" inputMode="numeric" className="field" placeholder="VD 150" /></label>
      <label className="label">Link ảnh chụp dashboard / bằng chứng<input name="proof_url" className="field" placeholder="Link Drive hoặc ảnh" /></label>
      <label className="label">Ghi chú<textarea name="note" className="field min-h-16" placeholder="VD live chung với đại lý [tên]" /></label>
      {msg && msg !== "ok" && <p className="rounded-lg bg-[#fee2e2] p-2.5 text-[13px] text-[#7f1d1d]">{msg}</p>}
      {msg === "ok" && <p className="rounded-lg bg-[#dcfce7] p-2.5 text-[13px] text-[#14532d]">Đã lưu phiên.</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu…" : "Lưu phiên"}</button>
    </form>
  );
}
