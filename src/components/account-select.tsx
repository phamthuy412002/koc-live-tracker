"use client";

import { useTransition } from "react";
import { mapAccount } from "@/app/(app)/actions";

export function AccountSelect({ username, value, kocs }: { username: string; value: string; kocs: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={`KOC cho @${username}`}
      className="field min-w-48"
      defaultValue={value}
      aria-busy={pending}
      onChange={(e) => start(() => mapAccount(username, e.target.value))}
    >
      <option value="">— Chưa gán —</option>
      {kocs.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
      <option value="skip">Bỏ qua (không theo dõi)</option>
    </select>
  );
}
