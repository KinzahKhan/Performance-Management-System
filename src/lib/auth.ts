import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { db } from "@/db";
import { employees, type Role } from "@/db/schema";
import { eq } from "drizzle-orm";
export { hashPassword, verifyPassword } from "./password";

const JWT_SECRET = process.env.JWT_SECRET || "dev-only-insecure-secret-change-me";
const COOKIE_NAME = "pms_session";
const SESSION_DAYS = 7;

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  title: string;
  department: string;
  managerId: number | null;
  hodId: number | null;
  mustResetPassword: boolean;
  joinDate: string;
};

export function signSession(user: SessionUser) {
  return jwt.sign(user, JWT_SECRET, { expiresIn: `${SESSION_DAYS}d` });
}

export async function createSessionCookie(user: SessionUser) {
  const token = signSession(user);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as SessionUser;
    return decoded;
  } catch {
    return null;
  }
}

/** Re-reads the employee row fresh from DB (role/manager may have changed since login). */
export async function getFreshSession(): Promise<SessionUser | null> {
  const session = await getSession();
  if (!session) return null;
  const rows = await db
    .select()
    .from(employees)
    .where(eq(employees.id, session.id))
    .limit(1);
  const emp = rows[0];
  if (!emp || !emp.active) return null;
  return {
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
  };
}

export function roleAtLeast(role: Role, target: Role[]) {
  return target.includes(role);
}

export const MASTER_ROLES: Role[] = ["FOUNDER"];
export const ADMIN_ROLES: Role[] = ["FOUNDER", "HR_ADMIN"];
