"use client";

import { useActionState, useTransition } from "react";
import { addMember, removeMember, setMemberRole } from "@/app/(app)/actions";

export function AddMemberForm() {
  const [error, action, pending] = useActionState(addMember, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="label flex-[1_1_260px]">
        Email Google
        <input name="email" type="email" required className="field" placeholder="ten@ikameglobal.com" autoComplete="off" />
      </label>
      <label className="label w-44">
        Quyền
        <select name="role" className="field" defaultValue="member">
          <option value="member">Thành viên</option>
          <option value="admin">Quản trị viên</option>
        </select>
      </label>
      <button className="btn-primary" disabled={pending}>{pending ? "Đang thêm…" : "Mời"}</button>
      {error && <p role="alert" className="w-full text-[13px] text-[#b91c1c]">{error}</p>}
    </form>
  );
}

export function RoleSelect({ email, role }: { email: string; role: "admin" | "member" }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={`Quyền của ${email}`}
      className="field w-40"
      defaultValue={role}
      aria-busy={pending}
      onChange={(e) => {
        const next = e.target.value as "admin" | "member";
        start(async () => {
          try {
            await setMemberRole(email, next);
          } catch (err) {
            e.target.value = role;
            alert((err as Error).message);
          }
        });
      }}
    >
      <option value="member">Thành viên</option>
      <option value="admin">Quản trị viên</option>
    </select>
  );
}

export function RemoveMember({ email }: { email: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="min-h-9 cursor-pointer px-2 text-[13px] font-medium text-[#b91c1c] disabled:opacity-50"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Gỡ ${email} khỏi hệ thống? Người này sẽ không đăng nhập được nữa.`)) return;
        start(async () => {
          try {
            await removeMember(email);
          } catch (err) {
            alert((err as Error).message);
          }
        });
      }}
    >
      Gỡ
    </button>
  );
}
