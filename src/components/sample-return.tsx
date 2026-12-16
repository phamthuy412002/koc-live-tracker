"use client";

import { useState, useTransition } from "react";
import { markSampleReturned } from "@/app/(app)/actions";
import { fmtDate } from "@/lib/format";

type Status = "out" | "full" | "partial";

/** Return status of one line: still at the KOC, all back, or part back (with how many). Members may set it. */
export function SampleReturn({ id, qty, returnedQty, returnedAt }: { id: string; qty: number; returnedQty: number | null; returnedAt: string | null }) {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<Status>(returnedQty == null ? "out" : returnedQty >= qty ? "full" : "partial");
  const save = (v: number | null) => start(() => markSampleReturned(id, v));
  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      <select
        aria-label="Trạng thái thu hồi"
        className={`field min-h-9 w-36 ${status === "full" ? "text-[#15803d]" : status === "partial" ? "text-[#b45309]" : ""}`}
        value={status}
        onChange={(e) => {
          const next = e.target.value as Status;
          setStatus(next);
          if (next === "out") save(null);
          if (next === "full") save(qty);
        }}
      >
        <option value="out">Đang ở KOC</option>
        <option value="full">Đã thu đủ</option>
        <option value="partial">Thu một phần</option>
      </select>
      {status === "partial" && (
        <input
          aria-label={`Số lượng đã thu (gửi ${qty})`}
          className="field min-h-9 w-20"
          inputMode="decimal"
          placeholder={`/${qty}`}
          defaultValue={returnedQty != null && returnedQty < qty ? returnedQty : ""}
          onBlur={(e) => {
            const v = Number(e.target.value.trim().replace(",", "."));
            if (e.target.value.trim() && v >= 0 && v !== returnedQty) save(v);
          }}
        />
      )}
      {returnedAt && status !== "out" && <span className="text-xs text-muted">thu {fmtDate(returnedAt)}</span>}
    </div>
  );
}
