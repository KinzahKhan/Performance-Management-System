"use client";

import { useEffect, useRef, useState } from "react";

export function NavDropdown({
  label,
  children,
  dark,
}: {
  label: string;
  children: React.ReactNode;
  dark?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`whitespace-nowrap text-sm px-3 py-2 rounded-full flex items-center gap-1 ${
          dark
            ? "text-slate-300 hover:text-white hover:bg-white/10"
            : "text-slate-600 hover:text-[#0138f0] hover:bg-[#eef2ff]"
        }`}
      >
        {label}
        <svg width="10" height="10" viewBox="0 0 10 10" className={`mt-px transition-transform ${open ? "rotate-180" : ""}`}>
          <path
            d="M2 3.5L5 6.5L8 3.5"
            stroke="currentColor"
            strokeWidth="1.4"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open && (
        // Clicking any link inside closes the menu; navigation unmounts this anyway,
        // but this also covers same-page anchors and keeps behavior consistent.
        <div
          onClick={() => setOpen(false)}
          className="absolute left-0 top-full mt-1.5 min-w-[190px] bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30"
        >
          {children}
        </div>
      )}
    </div>
  );
}
