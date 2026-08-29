"use client";

import { useActionState } from "react";
import { resetPasswordAction, type ResetPasswordState } from "@/actions/auth";

const initialState: ResetPasswordState = {};

export default function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(resetPasswordAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className="block text-sm font-medium mb-1">New password</label>
        <input name="newPassword" type="password" required minLength={8} className="input" />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Confirm password</label>
        <input name="confirmPassword" type="password" required minLength={8} className="input" />
      </div>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}
