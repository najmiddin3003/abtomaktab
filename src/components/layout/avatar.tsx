import { cn } from "@/lib/utils";

export const AVATAR_PRESETS: Record<string, { bg: string; fg: string }> = {
  blue: { bg: "#2563EB", fg: "#FFFFFF" },
  green: { bg: "#16A34A", fg: "#FFFFFF" },
  amber: { bg: "#D97706", fg: "#FFFFFF" },
  slate: { bg: "#334155", fg: "#F8FAFC" },
  rose: { bg: "#E11D48", fg: "#FFFFFF" },
  teal: { bg: "#0D9488", fg: "#FFFFFF" },
  violet: { bg: "#7C3AED", fg: "#FFFFFF" },
};

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";
}

export function Avatar({ name, preset, mediaId, size = 40, className }: { name: string; preset?: string | null; mediaId?: string | null; size?: number; className?: string }) {
  const p = AVATAR_PRESETS[preset ?? "blue"] ?? AVATAR_PRESETS.blue;
  if (mediaId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/api/media/${mediaId}`} alt={name} width={size} height={size} className={cn("rounded-full object-cover", className)} style={{ width: size, height: size }} />
    );
  }
  return (
    <span className={cn("inline-grid place-items-center rounded-full font-bold", className)} style={{ width: size, height: size, background: p.bg, color: p.fg, fontSize: size * 0.38 }} aria-label={name}>
      {initials(name)}
    </span>
  );
}
