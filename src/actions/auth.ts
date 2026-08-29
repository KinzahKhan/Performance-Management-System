"use server";

import { db } from "@/db";
import { employees } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  verifyPassword,
  createSessionCookie,
  clearSessionCookie,
  getFreshSession,
  hashPassword,
} from "@/lib/auth";
import { audit } from "@/lib/audit";
import { redirect } from "next/navigation";

export type LoginState = { error?: string };

export async function loginAction(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const rows = await db
    .select()
    .from(employees)
    .where(eq(employees.email, email))
    .limit(1);
  const emp = rows[0];

  if (!emp || !emp.active) {
    return { error: "Invalid email or password." };
  }
  const ok = await verifyPassword(password, emp.passwordHash);
  if (!ok) {
    return { error: "Invalid email or password." };
  }

  await createSessionCookie({
    id: emp.id,
    name: emp.name,
    email: emp.email,
    role: emp.role,
    title: emp.title,
    department: emp.department,
    managerId: emp.managerId,
    hodId: emp.hodId,
    mustResetPassword: emp.mustResetPassword,
    joinDate: emp.joinDate,
  });
  await audit(emp.id, "LOGIN", "employee", emp.id);
  redirect("/dashboard");
}

export async function logoutAction() {
  const session = await getFreshSession();
  if (session) await audit(session.id, "LOGOUT", "employee", session.id);
  await clearSessionCookie();
  redirect("/login");
}

export type ResetPasswordState = { error?: string; success?: boolean };

export async function resetPasswordAction(
  _prev: ResetPasswordState,
  formData: FormData
): Promise<ResetPasswordState> {
  const session = await getFreshSession();
  if (!session) redirect("/login");

  const newPassword = String(formData.get("newPassword") || "");
  const confirm = String(formData.get("confirmPassword") || "");
  if (newPassword.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }
  if (newPassword !== confirm) {
    return { error: "Passwords do not match." };
  }
  const hash = await hashPassword(newPassword);
  await db
    .update(employees)
    .set({ passwordHash: hash, mustResetPassword: false })
    .where(eq(employees.id, session.id));
  await audit(session.id, "PASSWORD_RESET", "employee", session.id);
  redirect("/dashboard");
}
