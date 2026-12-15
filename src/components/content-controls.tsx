"use client";

import { useActionState, useRef, useTransition } from "react";
import { addContent, deleteContent } from "@/app/(app)/actions";

export const CONTENT_KINDS = ["Video teaser", "Video tháng", "Video sự kiện", "Bài post", "Ảnh"];

export function AddContentForm({ kocs }: { kocs: { id: string; name: string }[] }) {
  const ref = useRef<HTMLFormElement>(null);
  const [msg, action, pending] = useActionState(async (prev: string | null, fd: FormData) => {
    const r = await addContent(prev, fd);
    if (r === "ok") ref.current?.reset();
    return r;
  }, null);
  return (
    <form ref={ref} action={action} className="card px-5 py-4">
      <h2 className="mb-3 text-[15px] font-semibold">Thêm nội dung đã đăng</h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] items-end gap-3">
        <label className="label">KOC<select name="koc_id" className="field" required>{kocs.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></label>
        <label className="label">Hạng mục<select name="kind" className="field">{CONTENT_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label className="label">Ngày đăng<input name="posted_at" type="date" className="field" /></label>
        <label className="label col-span-2 min-w-0">Link<input name="url" className="field" placeholder="https://www.tiktok.com/@…/video/…" required /></label>
        <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu…" : "Thêm"}</button>
      </div>
      {msg && msg !== "ok" && <p className="mt-3 text-[13px] text-[#b91c1c]">{msg}</p>}
    </form>
  );
}

export function DeleteContent({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="min-h-8 cursor-pointer text-xs text-[#b91c1c]" disabled={pending} onClick={() => window.confirm("Xoá link này?") && start(() => deleteContent(id))}>
      Xoá
    </button>
  );
}
