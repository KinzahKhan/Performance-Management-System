import { redirect } from "next/navigation";
import { getFreshSession, type SessionUser } from "./auth";
import type { Role } from "@/db/schema";

/** Use in server components / server actions to enforce auth + role. */
export async function requireSession(
  allowedRoles?: Role[]
): Promise<SessionUser> {
  const session = await getFreshSession();
  if (!session) redirect("/login");
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    redirect("/dashboard?error=forbidden");
  }
  return session;
}
