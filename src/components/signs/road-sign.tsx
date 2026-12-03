import { memo } from "react";
import { signSvg } from "@/data/signs";
import { cn } from "@/lib/utils";

/** Yo'l belgisi. SVG satri faqat ichki katalogdan quriladi (foydalanuvchi matni kiritilmaydi). */
export const RoadSign = memo(function RoadSign({ code, value, size = 72, className }: { code: string; value?: number; size?: number; className?: string }) {
  const svg = signSvg(code, value);
  if (!svg) return <div className={cn("grid place-items-center rounded-lg bg-surface-2 text-xs text-muted", className)} style={{ width: size, height: size }}>{code}</div>;
  return <span className={cn("inline-block shrink-0 [&>svg]:h-full [&>svg]:w-full", className)} style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
});
