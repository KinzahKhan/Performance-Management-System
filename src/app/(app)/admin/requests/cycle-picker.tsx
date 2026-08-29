"use client";

import CyclePicker from "@/components/cycle-picker";

// Thin wrapper around the shared cycle picker, pinned to this page's path —
// kept so the existing `import CyclePicker from "./cycle-picker"` in
// admin/requests/page.tsx doesn't need to change.
export default function RequestsCyclePicker({
  cycles,
  selectedId,
}: {
  cycles: { id: number; name: string }[];
  selectedId: number | null;
}) {
  return <CyclePicker cycles={cycles} selectedId={selectedId} basePath="/admin/requests" />;
}
