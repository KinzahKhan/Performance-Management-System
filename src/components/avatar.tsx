const PALETTE = [
  { bg: "#eef2ff", fg: "#0138f0" },
  { bg: "#ecfdf5", fg: "#059669" },
  { bg: "#fef3c7", fg: "#b45309" },
  { bg: "#f5f3ff", fg: "#7c3aed" },
  { bg: "#fef2f2", fg: "#dc2626" },
  { bg: "#f0fdfa", fg: "#0d9488" },
];

export function avatarStyle(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
}

// Explicit pixel dimensions rather than Tailwind's w-16/h-16-style utility
// classes — this project has repeatedly shown those utilities silently not
// applying in production rendering (see request-status-path.tsx), which for
// an avatar collapses the box to its content size while a flex ancestor's
// cross-axis stretch still pulls its height to match a taller sibling,
// producing a squeezed vertical "pill" instead of a circle. Inline pixel
// sizing can't be dropped that way.
const SIZE_PX: Record<number, { box: number; font: number }> = {
  7: { box: 28, font: 10 },
  9: { box: 36, font: 12 },
  12: { box: 48, font: 14 },
  16: { box: 64, font: 16 },
};

/**
 * A person's avatar — an uploaded photo (data: URL), a generic male/female
 * bitmoji-style icon, or an initials circle as the default fallback. Used
 * anywhere we show a person: nav bar, dashboard, review lists.
 */
export function Avatar({
  name,
  avatarUrl,
  size = 9,
  className = "",
  style,
}: {
  name: string;
  avatarUrl?: string | null;
  size?: 7 | 9 | 12 | 16;
  className?: string;
  style?: React.CSSProperties;
}) {
  const dims = SIZE_PX[size] ?? SIZE_PX[9];
  const box: React.CSSProperties = {
    width: dims.box,
    height: dims.box,
    minWidth: dims.box,
    minHeight: dims.box,
    maxWidth: dims.box,
    maxHeight: dims.box,
    borderRadius: 9999,
    flexShrink: 0,
    flexGrow: 0,
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    lineHeight: 1,
    overflow: "hidden",
  };

  if (avatarUrl?.startsWith("data:image")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name}
        className={className}
        style={{ ...box, objectFit: "cover", ...style }}
      />
    );
  }

  if (avatarUrl === "bitmoji:male" || avatarUrl === "bitmoji:female") {
    const av = avatarUrl === "bitmoji:male" ? { bg: "#eef2ff", fg: "#0138f0" } : { bg: "#fdf2f8", fg: "#db2777" };
    return (
      <div className={className} style={{ ...box, background: av.bg, ...style }}>
        <BitmojiIcon variant={avatarUrl === "bitmoji:male" ? "male" : "female"} color={av.fg} />
      </div>
    );
  }

  const av = avatarStyle(name);
  return (
    <div
      className={className}
      style={{
        ...box,
        background: av.bg,
        color: av.fg,
        fontWeight: 600,
        fontSize: dims.font,
        ...style,
      }}
    >
      {initials(name)}
    </div>
  );
}

export function BitmojiIcon({ variant, color }: { variant: "male" | "female"; color: string }) {
  if (variant === "female") {
    return (
      <svg viewBox="0 0 40 40" width="72%" height="72%" fill="none">
        {/* longer hair silhouette behind the head */}
        <path d="M20 5c6 0 10 4.7 10 11 0 3.5-.8 6-1.8 8.2-.6-.4-1.2-.7-1.9-1 .9-1.8 1.4-3.9 1.4-6.2 0-5-3-8.5-7.7-8.5S12.3 12 12.3 17c0 2.3.5 4.4 1.4 6.2-.7.3-1.3.6-1.9 1C10.8 22 10 19.5 10 16c0-6.3 4-11 10-11Z" fill={color} />
        <circle cx="20" cy="17" r="7.3" fill={color} />
        <path d="M6 33c0-6 6.3-10.3 14-10.3S34 27 34 33v1H6v-1Z" fill={color} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 40 40" width="70%" height="70%" fill="none">
      <circle cx="20" cy="15.5" r="8" fill={color} />
      <path d="M6 32.5c0-6.2 6.3-10.5 14-10.5s14 4.3 14 10.5v.5H6v-.5Z" fill={color} />
    </svg>
  );
}
