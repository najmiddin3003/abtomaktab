"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { api, FetchError } from "@/lib/fetcher";

/** To'liq imtihon yozuvini yaratadi (yoki faolini oladi) va nazariy qismni boshlaydi. */
export function StartFullExam({ disabled, label = "To'liq imtihonni boshlash" }: { disabled?: boolean; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="lg"
      disabled={busy || disabled}
      onClick={async () => {
        setBusy(true);
        try {
          const fe = await api<{ id: string; status: string; theorySessionId: string | null }>("/api/full-exam", { method: "POST" });
          if (fe.status === "PRACTICAL") {
            router.push(`/simulator?mode=FULL&fullExam=${fe.id}`);
            return;
          }
          if (fe.theorySessionId) {
            router.push(`/exam/${fe.theorySessionId}`);
            return;
          }
          const s = await api<{ id: string }>("/api/exams/theory", { method: "POST", json: { mode: "FULL", pool: "VERIFIED", fullExamId: fe.id } });
          router.push(`/exam/${s.id}`);
        } catch (e) {
          setBusy(false);
          toast.error("To'liq imtihonni boshlab bo'lmadi", e instanceof FetchError ? e.message : undefined);
          router.refresh();
        }
      }}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
      {label}
    </Button>
  );
}
