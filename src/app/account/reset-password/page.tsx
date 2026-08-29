import { getFreshSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import ResetPasswordForm from "./reset-form";

export default async function ResetPasswordPage() {
  const session = await getFreshSession();
  if (!session) redirect("/login");

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-xl font-semibold">Set a new password</h1>
          <p className="text-sm text-slate-500 mt-1">
            {session.mustResetPassword
              ? "For security, please set your own password before continuing."
              : "Update your password."}
          </p>
        </div>
        <div className="card">
          <ResetPasswordForm />
        </div>
      </div>
    </div>
  );
}
