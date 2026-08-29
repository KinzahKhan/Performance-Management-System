"use client";

import { useActionState } from "react";
import { updateSmtpSettingsAction, type ActionState } from "@/actions/settings";

const initialState: ActionState = {};

export default function SmtpForm({ settings }: { settings: Record<string, string> }) {
  const [state, formAction, pending] = useActionState(updateSmtpSettingsAction, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">SMTP Host</label>
          <input name="smtp_host" defaultValue={settings.smtp_host} className="input" placeholder="smtp.gmail.com" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Port</label>
          <input name="smtp_port" defaultValue={settings.smtp_port || "587"} className="input" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Username</label>
          <input name="smtp_user" defaultValue={settings.smtp_user} className="input" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Password / App Password</label>
          <input name="smtp_pass" type="password" className="input" placeholder="Leave blank to keep existing" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">From name</label>
          <input name="smtp_from_name" defaultValue={settings.smtp_from_name} className="input" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">From email</label>
          <input name="smtp_from_email" defaultValue={settings.smtp_from_email} className="input" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="smtp_secure" defaultChecked={settings.smtp_secure === "true"} />
        Use TLS (port 465)
      </label>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-green-600">{state.success}</p>}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Saving…" : "Save SMTP settings"}
      </button>
    </form>
  );
}
