import Link from "next/link";
import { logoutAction } from "@/actions/auth";
import type { SessionUser } from "@/lib/auth";
import { NavDropdown } from "./nav-dropdown";
import { Avatar } from "./avatar";

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="block whitespace-nowrap text-sm text-slate-600 hover:text-[#0138f0] px-3 py-2 rounded-lg hover:bg-[#eef2ff]"
    >
      {children}
    </Link>
  );
}

function TopLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="whitespace-nowrap text-sm text-slate-300 hover:text-white px-3 py-2 rounded-full hover:bg-white/10"
    >
      {children}
    </Link>
  );
}

export function NavBar({ session, avatarUrl }: { session: SessionUser; avatarUrl?: string | null }) {
  const isManager = session.role === "LINE_MANAGER";
  const isHod = session.role === "HOD";
  const isAdmin = session.role === "HR_ADMIN" || session.role === "FOUNDER";
  const hasReviewerAccess = isManager || isHod || isAdmin;

  return (
    <header className="sticky top-0 z-10" style={{ background: "#0a0a0f" }}>
      <div className="max-w-6xl mx-auto px-4 flex items-center justify-between h-16 gap-2">
        <div className="flex items-center gap-1 min-w-0">
          <Link href="/dashboard" className="flex items-center gap-2 mr-4 whitespace-nowrap">
            <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-white text-[#0a0a0f] text-xs font-bold shrink-0">
              PM
            </span>
            <span className="font-semibold text-sm text-white">Performance MS</span>
          </Link>
          <TopLink href="/dashboard">Dashboard</TopLink>

          <NavDropdown label="My Work" dark>
            <NavLink href="/goals">Goals</NavLink>
            <NavLink href="/appraisal/self">Self-Appraisal</NavLink>
            <NavLink href="/my/history">My History</NavLink>
            <NavLink href="/account/profile">My Profile</NavLink>
          </NavDropdown>

          {hasReviewerAccess && (
            <NavDropdown label="Reviews" dark>
              <NavLink href="/appraisal/team">Team Reviews</NavLink>
              {(isHod || isAdmin) && <NavLink href="/appraisal/hod">HOD Sign-off</NavLink>}
              <NavLink href="/final-review">Final Review</NavLink>
              <NavLink href="/goal-library/review">Goal Library Review</NavLink>
            </NavDropdown>
          )}

          {(isAdmin || isManager || isHod) && (
            <NavDropdown label="Admin" dark>
              <NavLink href={isAdmin ? "/admin/cycles" : "/admin"}>Control Panel</NavLink>
              {isAdmin && <NavLink href="/founder/summary">Review Decisions</NavLink>}
            </NavDropdown>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link href="/account/profile" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <Avatar name={session.name} avatarUrl={avatarUrl} size={7} />
            <span className="text-xs text-slate-400 hidden lg:inline">
              {session.name} · {session.title}
            </span>
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="text-sm font-medium bg-white text-[#0a0a0f] hover:bg-slate-100 rounded-full px-4 py-1.5 transition-colors"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
