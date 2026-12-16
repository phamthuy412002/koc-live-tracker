"use client";

import { useActionState } from "react";
import { createOwnerPassword, signInWithPassword } from "./actions";

function Problem({ text }: { text: string | null }) {
  return text ? <p role="alert" className="text-[13px] leading-relaxed text-[#b91c1c]">{text}</p> : null;
}

export function PasswordForm({ next }: { next?: string }) {
  const [error, action, pending] = useActionState(signInWithPassword, null);
  const [ownerError, ownerAction, ownerPending] = useActionState(createOwnerPassword, null);
  return (
    <div className="flex flex-col gap-6">
      <form action={action} className="flex flex-col gap-3">
        <input type="hidden" name="next" value={next ?? ""} />
        <label className="label">
          Email
          <input name="email" type="email" required autoComplete="username" className="field" />
        </label>
        <label className="label">
          Mật khẩu
          <input name="password" type="password" required autoComplete="current-password" className="field" />
        </label>
        <Problem text={error} />
        <button className="btn-primary min-h-11" disabled={pending}>{pending ? "Đang đăng nhập…" : "Đăng nhập"}</button>
      </form>

      <details className="rounded-lg border border-line px-4 py-3">
        <summary className="cursor-pointer text-[13px] font-semibold">Chủ tài khoản quản trị: tạo mật khẩu lần đầu</summary>
        <form action={ownerAction} className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="next" value={next ?? ""} />
          <label className="label">
            Email quản trị
            <input name="email" type="email" required autoComplete="username" className="field" />
          </label>
          <label className="label">
            Mật khẩu mới (ít nhất 8 ký tự)
            <input name="password" type="password" required minLength={8} autoComplete="new-password" className="field" />
          </label>
          <label className="label">
            Nhập lại mật khẩu
            <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className="field" />
          </label>
          <Problem text={ownerError} />
          <button className="btn-primary" disabled={ownerPending}>{ownerPending ? "Đang tạo…" : "Tạo mật khẩu và đăng nhập"}</button>
        </form>
      </details>
    </div>
  );
}
