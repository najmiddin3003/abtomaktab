"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { api, FetchError } from "@/lib/fetcher";

/** Admin amallari: so'rov, xabar va sahifani yangilash */
export function useMutation() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async <T,>(url: string, init: RequestInit & { json?: unknown }, ok?: string): Promise<T | null> => {
    setBusy(true);
    try {
      const r = await api<T>(url, init);
      if (ok) toast.success(ok);
      router.refresh();
      return r;
    } catch (e) {
      toast.error("Amal bajarilmadi", e instanceof FetchError ? e.message + detailText(e.details) : "Kutilmagan xatolik.");
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

function detailText(d: unknown) {
  if (!Array.isArray(d) || !d.length) return "";
  return " " + d.slice(0, 3).map((x: { path?: string; message?: string }) => `${x.path ? x.path + ": " : ""}${x.message ?? ""}`).join("; ");
}
