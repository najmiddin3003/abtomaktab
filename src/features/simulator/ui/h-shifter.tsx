"use client";
import { useCallback, useEffect, useRef, useState } from "react";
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
}) {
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
          <radialGradient id="knob" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#4B5563" />
            <stop offset="100%" stopColor="#0B0F17" />
          </radialGradient>
        </defs>
        <rect x={-1.45} y={-1.6} width={2.9} height={3.2} rx={0.35} fill="#111827" stroke="#1F2937" strokeWidth={0.03} />
        {/* Yo'laklar */}
        <g stroke="#030712" strokeWidth={0.22} strokeLinecap="round" fill="none">
          <path d="M -1 0 L 1 0" />
          {[-1, 0, 1].map((c) => (
            <path key={c} d={`M ${c} -1 L ${c} 1`} />
          ))}
        </g>
        {/* Uzatma raqamlari */}
        {SHIFT_GEARS.map((g) => {
          const p = GATE[g];
          const isTarget = target === g;
          const isOn = engaged === g;
          return (
            <g key={g}>
              {isTarget && <circle cx={sx(p.x)} cy={sy(p.y) + (p.y > 0 ? -0.33 : 0.33)} r={0.2} fill="none" stroke="#F59E0B" strokeWidth={0.05} className="animate-pulse" />}
              <text x={sx(p.x)} y={sy(p.y) + (p.y > 0 ? -0.24 : 0.43)} textAnchor="middle" fontSize={0.3} fontWeight={800} fill={isOn ? "#22C55E" : isTarget ? "#F59E0B" : g === "R" ? "#FCA5A5" : "#CBD5E1"}>
                {g}
              </text>
            </g>
          );
        })}
        <text x={0.06} y={-0.08} fontSize={0.16} fill="#64748B">
          N
        </text>
        {/* Dastak */}
        <g style={{ transform: `translate(${sx(pos.x)}px, ${sy(pos.y)}px)`, transition: dragging ? "none" : "transform 140ms ease-out" }}>
          <circle r={0.24} fill="url(#knob)" stroke={grind ? "#EF4444" : engaged ? "#22C55E" : "#94A3B8"} strokeWidth={grind ? 0.07 : 0.04} />
          <circle r={0.07} fill="#94A3B8" opacity={0.6} />
        </g>
        {grind && (
          <text x={0} y={1.52} textAnchor="middle" fontSize={0.17} fill="#EF4444" fontWeight={700}>
            Xirr! Uzatma kirmadi
          </text>
        )}
      </svg>
    </div>
  );
}
