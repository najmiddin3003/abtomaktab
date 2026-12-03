"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, FetchError } from "@/lib/fetcher";

/** Serverda yangi nazariy imtihon sessiyasini yaratib, imtihon oynasiga o'tadi. */
export function StartExamButton({
  mode,
  pool = "VERIFIED",
  ticketNo,
  fullExamId,
  children,
  ...props
}: { mode: "EXAM" | "TICKET" | "FULL"; pool?: "VERIFIED" | "EDUCATIONAL"; ticketNo?: number; fullExamId?: string } & ButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      {...props}
      disabled={busy || props.disabled}
      onClick={async () => {
        setBusy(true);
        try {
          const r = await api<{ id: string }>("/api/exams/theory", { method: "POST", json: { mode, pool, ticketNo, fullExamId } });
          router.push(`/exam/${r.id}`);
        } catch (e) {
          setBusy(false);
          toast.error("Imtihonni boshlab bo'lmadi", e instanceof FetchError ? e.message : undefined);
        }
      }}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
      {children}
    </Button>
  );
}
