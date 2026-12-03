"use client";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { PracticalModeT } from "@/lib/practical/types";

/** 3D simulyator faqat brauzerda yuklanadi (WebGL, Web Audio, WASM fizika). */
const Simulator = dynamic(() => import("./simulator").then((m) => m.Simulator), {
  ssr: false,
  loading: () => (
    <div className="grid min-h-dvh place-items-center text-muted">
      <span className="flex items-center gap-2 text-sm">
        <Loader2 className="size-4 animate-spin" /> 3D simulyator yuklanmoqda…
      </span>
    </div>
  ),
});

export function SimulatorLoader(props: { mode: PracticalModeT; exerciseCode?: string; fullExamId?: string; backHref: string }) {
  return <Simulator {...props} />;
}
