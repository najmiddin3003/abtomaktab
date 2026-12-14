"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ENGAGE_AT, GATE, gearAtPos, moveLever, nudgeLever, SHIFT_GEARS, type LeverGear, type LeverPos, type ShiftGear } from "../gearbox";

/**
 * Mexanik uzatmalar qutisi dastagi (H-sxema): sichqoncha/barmoq bilan sudraladi yoki strelkalar bilan.
 * Dastak faqat yo'laklar bo'ylab harakatlanadi; uzatmaga to'liq kiritilganda `onShift` chaqiriladi.
 * `onShift` false qaytarsa (mufta bosilmagan va h.k.) — dastak "xirillab" orqaga qaytadi.
 */
export function HShifter({
  gear,
  onShift,
  size = 220,
  target = null,
  disabled = false,
  keyboard = false,
  className,
  label = "Uzatmalar dastagi",
  guide = true,
}: {
  gear: LeverGear;
  onShift: (g: LeverGear) => boolean;
  size?: number;
  /** Ko'rsatib qo'yiladigan uzatma (mashqda) */
  target?: ShiftGear | null;
  disabled?: boolean;
  /** Strelkalar bilan boshqarish (sahifa darajasida) */
  keyboard?: boolean;
  className?: string;
  label?: string;
  /** H-sxema yo'laklarini xira chiziq bilan ko'rsatish */
  guide?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const [pos, setPos] = useState<LeverPos>(() => (gear === "N" ? { x: 0, y: 0 } : GATE[gear]));
  const [grind, setGrind] = useState(false);
  useEffect(() => {
    if (!grind) return;
    const t = setTimeout(() => setGrind(false), 450);
    return () => clearTimeout(t);
  }, [grind]);
  const [dragging, setDragging] = useState(false);
  const posRef = useRef(pos);
  const gearRef = useRef(gear);
  const svgRef = useRef<SVGSVGElement>(null);
  // Tashqi (haqiqiy) uzatma — render paytida; dastak o'zi almashtirganda darhol yangilanadi (tez bosishlarda eski qiymat o'qilmasin)
  const propGear = useRef(gear);
  if (propGear.current !== gear) {
    propGear.current = gear;
    gearRef.current = gear;
  }

  const apply = useCallback(
    (next: LeverPos) => {
      const cur = gearRef.current;
      const g = gearAtPos(next);
      if (g && g !== cur) {
        if (onShift(g)) gearRef.current = g;
        else {
          // Kirmadi: dastak sinxronizator oldida to'xtaydi va orqaga qaytadi
          next = { x: next.x, y: Math.sign(next.y) * 0.5 };
          setGrind(true);
        }
      } else if (!g && cur !== "N" && Math.abs(next.y) < ENGAGE_AT - 0.3) {
        if (onShift("N")) gearRef.current = "N";
        else next = GATE[cur];
      }
      posRef.current = next;
      setPos(next);
    },
    [onShift],
  );

  // Tashqaridan uzatma o'zgarsa (klaviatura raqamlari, avtopilot) — dastak shu joyga
  useEffect(() => {
    if (dragging) return;
    const p = posRef.current;
    const cur = gearAtPos(p);
    if (gear === "N" ? cur !== null : cur !== gear) {
      const next = gear === "N" ? { x: 0, y: 0 } : GATE[gear];
      posRef.current = next;
      setPos(next);
    }
  }, [gear, dragging]);

  const toGate = (e: { clientX: number; clientY: number }): LeverPos => {
    const r = svgRef.current!.getBoundingClientRect();
    // viewBox: −1.5..1.5 (x), −1.65..1.65 (y, pastga musbat)
    const x = ((e.clientX - r.left) / r.width) * 3 - 1.5;
    const y = -(((e.clientY - r.top) / r.height) * 3.3 - 1.65);
    return { x, y };
  };

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDragging(true);
    apply(moveLever(posRef.current, toGate(e)));
  };
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || disabled) return;
    apply(moveLever(posRef.current, toGate(e)));
  };
  const onUp = () => {
    if (!dragging) return;
    setDragging(false);
    // Uzatmaga kiritilmagan bo'lsa — prujina dastakni neytral markaziga qaytaradi
    if (!gearAtPos(posRef.current)) apply({ x: 0, y: 0 });
  };

  useEffect(() => {
    if (!keyboard || disabled) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      const dir = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const)[e.key as "ArrowLeft"];
      if (!dir) return;
      e.preventDefault();
      apply(nudgeLever(posRef.current, dir));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [keyboard, disabled, apply]);

  const sx = (x: number) => x;
  const sy = (y: number) => -y;
  const engaged = gearAtPos(pos);
  return (
    <div className={cn("select-none", className)} data-testid="h-shifter" data-gear={gear}>
      <svg
        ref={svgRef}
        viewBox="-1.5 -1.65 3 3.3"
        width={size}
        height={size * 1.1}
        role="img"
        aria-label={`${label}: ${gear === "N" ? "neytral" : gear === "R" ? "orqaga" : `${gear}-uzatma`}`}
        className={cn("touch-none", disabled ? "opacity-70" : "cursor-grab", dragging && "cursor-grabbing")}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <defs>
          <linearGradient id={`${uid}-console`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#23262d" />
            <stop offset="100%" stopColor="#0c0e12" />
          </linearGradient>
          <radialGradient id={`${uid}-boot`} cx={0.5 + pos.x * 0.12} cy={0.5 - pos.y * 0.12} r="0.62">
            <stop offset="0%" stopColor="#3a332e" />
            <stop offset="55%" stopColor="#221e1b" />
            <stop offset="100%" stopColor="#0d0b0a" />
          </radialGradient>
          <radialGradient id={`${uid}-knob`} cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#6b7280" />
            <stop offset="35%" stopColor="#2a2e35" />
            <stop offset="100%" stopColor="#050608" />
          </radialGradient>
          <linearGradient id={`${uid}-chrome`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f1f5f9" />
            <stop offset="45%" stopColor="#64748b" />
            <stop offset="70%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <filter id={`${uid}-shadow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="0.07" />
          </filter>
        </defs>
        {/* Markaziy konsol paneli */}
        <rect x={-1.47} y={-1.62} width={2.94} height={3.24} rx={0.32} fill={`url(#${uid}-console)`} stroke="#3b3f47" strokeWidth={0.025} />
        <rect x={-1.4} y={-1.55} width={2.8} height={3.1} rx={0.27} fill="none" stroke="#000" strokeOpacity={0.6} strokeWidth={0.02} />
        {/* Charm g'ilof: burmalar dastak tomon tortiladi */}
        <circle r={1.36} fill="#060708" />
        <circle r={1.32} fill={`url(#${uid}-boot)`} />
        <g fill="none" strokeLinecap="round">
          {Array.from({ length: 14 }, (_, k) => {
            const a = (k / 14) * Math.PI * 2 + 0.2;
            const ox = Math.cos(a) * 1.28;
            const oy = Math.sin(a) * 1.28;
            const lx = sx(pos.x) * 0.92;
            const ly = sy(pos.y) * 0.92;
            const mx = (ox + lx) / 2 + Math.cos(a + 1.3) * 0.18;
            const my = (oy + ly) / 2 + Math.sin(a + 1.3) * 0.18;
            return (
              <g key={k}>
                <path d={`M ${ox} ${oy} Q ${mx} ${my} ${lx} ${ly}`} stroke="#000" strokeOpacity={0.55} strokeWidth={0.05} />
                <path d={`M ${ox + 0.03} ${oy + 0.02} Q ${mx + 0.03} ${my + 0.02} ${lx} ${ly}`} stroke="#fff" strokeOpacity={0.06} strokeWidth={0.03} />
              </g>
            );
          })}
        </g>
        <circle r={1.25} fill="none" stroke="#a8946f" strokeOpacity={0.55} strokeWidth={0.018} strokeDasharray="0.05 0.04" />
        {/* Yo'riqnoma: H-sxema yo'laklari (o'rganish uchun, xira) */}
        {guide && (
          <g stroke="#fff" strokeOpacity={0.1} strokeWidth={0.09} strokeLinecap="round" fill="none">
            <path d="M -1 0 L 1 0" />
            {[-1, 0, 1].map((c) => (
              <path key={c} d={`M ${c} -1 L ${c} 1`} />
            ))}
          </g>
        )}
        {SHIFT_GEARS.map((g) => {
          const p = GATE[g];
          const isTarget = target === g;
          const isOn = engaged === g;
          return (
            <g key={g}>
              {isTarget && <circle cx={sx(p.x)} cy={sy(p.y)} r={0.36} fill="#F59E0B" fillOpacity={0.12} stroke="#F59E0B" strokeWidth={0.05} className="animate-pulse" />}
              <text x={sx(p.x) * 1.08} y={sy(p.y) * 1.3 + 0.09} textAnchor="middle" fontSize={0.26} fontWeight={800} fill={isOn ? "#4ADE80" : isTarget ? "#FBBF24" : g === "R" ? "#F87171" : "#E2E8F0"} fillOpacity={isOn || isTarget ? 1 : 0.55}>
                {g}
              </text>
            </g>
          );
        })}
        {/* Dastak: soya, xrom halqa, shar shaklidagi bosh (ustida H-sxema o'yilgan) */}
        <g style={{ transform: `translate(${sx(pos.x)}px, ${sy(pos.y)}px)`, transition: dragging ? "none" : "transform 140ms ease-out" }}>
          <ellipse cx={0.1} cy={0.13} rx={0.42} ry={0.38} fill="#000" opacity={0.65} filter={`url(#${uid}-shadow)`} />
          <circle r={0.41} fill={`url(#${uid}-chrome)`} />
          <circle r={0.41} fill="none" stroke={grind ? "#EF4444" : engaged ? "#22C55E" : "transparent"} strokeWidth={0.07} />
          <circle r={0.35} fill={`url(#${uid}-knob)`} />
          <ellipse cx={-0.11} cy={-0.13} rx={0.12} ry={0.07} fill="#fff" opacity={0.18} transform="rotate(-30 -0.11 -0.13)" />
          <g transform="scale(0.13)" stroke="#e5e7eb" strokeOpacity={0.85} strokeWidth={0.18} strokeLinecap="round" fill="none">
            <path d="M -1 0 L 1 0 M -1 -1 L -1 1 M 0 -1 L 0 1 M 1 -1 L 1 1" />
          </g>
          {engaged && <circle cx={sx(GATE[engaged].x) * 0.13} cy={sy(GATE[engaged].y) * 0.13} r={0.045} fill="#4ADE80" />}
        </g>
        {grind && (
          <text x={0} y={1.56} textAnchor="middle" fontSize={0.17} fill="#EF4444" fontWeight={700}>
            Xirr! Uzatma kirmadi
          </text>
        )}
      </svg>
    </div>
  );
}
