"use client";

import { useActionState, useTransition } from "react";
import { addMember, removeMember, setMemberPassword, setMemberRole } from "@/app/(app)/actions";

export function AddMemberForm({ withPassword = false }: { withPassword?: boolean }) {
  const [error, action, pending] = useActionState(addMember, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="label flex-[1_1_260px]">
        {withPassword ? "Email" : "Email Google"}
        <input name="email" type="email" required className="field" placeholder="ten@ikameglobal.com" autoComplete="off" />
      </label>
      {withPassword && (
        <label className="label flex-[1_1_200px]">
          Mật khẩu (ít nhất 8 ký tự)
          <input name="password" type="text" required minLength={8} className="field" autoComplete="new-password" />
        </label>
      )}
      <label className="label w-44">
        Quyền
        <select name="role" className="field" defaultValue="member">
          <option value="member">Thành viên</option>
          <option value="admin">Quản trị viên</option>
        </select>
      </label>
      <button className="btn-primary" disabled={pending}>{pending ? "Đang thêm…" : withPassword ? "Cấp tài khoản" : "Mời"}</button>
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

export function ResetPassword({ email }: { email: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="min-h-9 cursor-pointer px-2 text-[13px] font-medium text-ink underline-offset-2 hover:underline disabled:opacity-50"
      disabled={pending}
      onClick={() => {
        const password = window.prompt(`Mật khẩu mới cho ${email} (ít nhất 8 ký tự):`);
        if (!password) return;
        start(async () => {
          try {
            await setMemberPassword(email, password);
            alert(`Đã đặt mật khẩu mới cho ${email}.`);
          } catch (err) {
            alert((err as Error).message);
          }
        });
      }}
    >
      {pending ? "Đang đặt…" : "Đặt lại mật khẩu"}
    </button>
  );
}
