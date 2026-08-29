import { getFreshSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import LoginForm from "./login-form";

export default async function LoginPage() {
  const session = await getFreshSession();
  if (session) redirect("/dashboard");

  return (
    <div
      className="flex-1 flex items-center justify-center p-6 relative overflow-hidden"
      style={{
        background:
          "radial-gradient(ellipse 900px 500px at 50% 100%, rgba(1,56,240,0.35), transparent 70%), #0a0a0f",
      }}
    >
      <div className="w-full max-w-sm relative">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-xl mx-auto mb-4 flex items-center justify-center bg-white text-[#0a0a0f] font-bold">
            PM
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">Performance Management</h1>
          <p className="text-sm text-slate-400 mt-1">Numbers.pk</p>
        </div>
        <div className="card">
          <LoginForm />
        </div>
        <p className="text-xs text-slate-500 text-center mt-6">
          Forgot your password? Contact HR to have it reset.
        </p>
      </div>
    </div>
  );
}
