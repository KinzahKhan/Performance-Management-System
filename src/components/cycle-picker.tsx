"use client";

import { useRouter } from "next/navigation";

/**
 * Generic cycle `<select>` that navigates to `${basePath}?${paramName}=<id>`
 * on change. Shared by /admin/requests and /admin/reports so both pages'
 * "which cycle" picker stay in sync instead of drifting as two copies.
 */
export default function CyclePicker({
  cycles,
  selectedId,
  basePath,
  paramName = "cycle",
}: {
  cycles: { id: number; name: string }[];
  selectedId: number | null;
  basePath: string;
  paramName?: string;
}) {
  const router = useRouter();
  return (
    <select
      className="input"
      style={{ width: "auto" }}
      value={selectedId ?? ""}
      onChange={(e) => router.push(`${basePath}?${paramName}=${e.target.value}`)}
    >
      {cycles.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
