import { requireSession } from "@/lib/guard";
import { getEmployee } from "@/lib/queries";
import { NavBar } from "@/components/nav-bar";
import { redirect } from "next/navigation";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();

  if (session.mustResetPassword) {
    redirect("/account/reset-password");
  }

  // Fetched fresh (not from the JWT) so an avatar change shows up immediately
  // without needing to log out and back in.
  const me = await getEmployee(session.id);

  return (
    <div className="flex-1 flex flex-col">
      <NavBar session={session} avatarUrl={me?.avatarUrl ?? null} />
      <main className="flex-1 w-full mx-auto px-6 md:px-10 py-8" style={{ maxWidth: 1680 }}>
        {children}
      </main>
    </div>
  );
}
