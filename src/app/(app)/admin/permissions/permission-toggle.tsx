"use client";

import { useState, useTransition } from "react";
import { setRolePermissionAction } from "@/actions/permissions";
import type { PermissionKey } from "@/lib/permissions";
import type { Role } from "@/db/schema";

export default function PermissionToggle({
  role,
  permKey,
  initialEnabled,
}: {
  role: Role;
  permKey: PermissionKey;
  initialEnabled: boolean;
}) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      aria-pressed={enabled}
      onClick={() => {
        const next = !enabled;
        setEnabled(next);
        startTransition(() => setRolePermissionAction(role, permKey, next));
      }}
      style={{
        width: 38,
        height: 22,
        borderRadius: 9999,
        background: enabled ? "#0138f0" : "#e2e8f0",
        position: "relative",
        border: "none",
        cursor: pending ? "default" : "pointer",
        opacity: pending ? 0.6 : 1,
        flexShrink: 0,
        transition: "background 0.15s ease",
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 2,
          left: enabled ? 18 : 2,
          width: 18,
          height: 18,
          borderRadius: 9999,
          background: "#ffffff",
          boxShadow: "0 1px 2px rgba(0,0,0,.2)",
          transition: "left 0.15s ease",
        }}
      />
    </button>
  );
}
