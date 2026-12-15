"use client";

import { useActionState } from "react";
import { setKocHandle } from "@/app/(app)/actions";

export function HandleInput({ id, name }: { id: string; name: string }) {
  const [error, action, pending] = useActionState(setKocHandle.bind(null, id), null);
  return (
    <form action={action} className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <label className="w-24 flex-none truncate text-[13px] font-medium" htmlFor={`h-${id}`}>{name}</label>
        <input id={`h-${id}`} name="handle" className="field min-h-9" placeholder="@tiktok_id hoặc link kênh" required />
        <button className="btn min-h-9 flex-none px-3 text-xs" disabled={pending}>{pending ? "…" : "Lưu"}</button>
      </div>
      {error && <p className="text-xs text-[#b91c1c]">{error}</p>}
    </form>
  );
}
