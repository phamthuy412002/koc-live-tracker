"use client";

import { useTransition } from "react";
import { markSampleReturned } from "@/app/(app)/actions";

export function SampleReturn({ id, qty, returnedQty, returned }: { id: string; qty: number; returnedQty: number | null; returned: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center gap-2">
      <input
        type="checkbox"
        aria-label="Đã nhận lại đủ"
        className="h-5 w-5"
        defaultChecked={returned}
        aria-busy={pending}
        onChange={(e) => start(() => markSampleReturned(id, e.target.checked ? qty : null))}
      />
      <input
        aria-label="Số lượng nhận lại"
        className="field min-h-9 w-20"
        inputMode="decimal"
        placeholder={String(qty)}
        defaultValue={returnedQty ?? ""}
        aria-busy={pending}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (v !== String(returnedQty ?? "")) start(() => markSampleReturned(id, v === "" ? null : Number(v)));
        }}
      />
    </div>
  );
}
