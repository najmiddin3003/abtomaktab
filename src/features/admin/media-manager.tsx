"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { toast } from "@/components/ui/toast";
import { api, FetchError } from "@/lib/fetcher";
import { formatDate } from "@/lib/utils";
import { useMutation } from "./use-mutation";

export function MediaManager({ items }: { items: { id: string; mime: string; size: number; createdAt: string; url: string; used: number }[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { busy, run } = useMutation();
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    let ok = 0;
    for (const f of Array.from(files).slice(0, 10)) {
      const fd = new FormData();
      fd.append("file", f);
      try {
        await api("/api/admin/media", { method: "POST", body: fd });
        ok++;
      } catch (e) {
        toast.error(`${f.name}: yuklanmadi`, e instanceof FetchError ? e.message : undefined);
      }
    }
    setUploading(false);
    if (input.current) input.current.value = "";
    if (ok) toast.success(`${ok} ta rasm yuklandi`);
    router.refresh();
  };
  return (
    <div>
      <div className="mb-5">
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple className="sr-only" id="media-up" onChange={(e) => upload(e.target.files)} />
        <Button asChild disabled={uploading}><label htmlFor="media-up" className="cursor-pointer">{uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Rasm yuklash</label></Button>
      </div>
      {items.length === 0 ? (
        <EmptyState title="Hali rasm yuklanmagan" description="Yuklangan rasmlarni savol tahrirlash sahifasida tanlash mumkin." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((m) => (
            <Card key={m.id} className="overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt="" loading="lazy" className="aspect-video w-full bg-surface-2 object-contain" />
              <div className="space-y-1 p-3 text-xs">
                <div className="truncate font-mono">{m.id}</div>
                <div className="text-muted">{m.mime.replace("image/", "").toUpperCase()} · {Math.round(m.size / 1024)} KB · {formatDate(m.createdAt, false)}</div>
                <div className="text-muted">{m.used ? `${m.used} ta savolda` : "Ishlatilmagan"}</div>
                <div className="flex gap-1 pt-1">
                  <Button size="icon-sm" variant="ghost" aria-label="Manzilni nusxalash" onClick={() => { navigator.clipboard?.writeText(m.url); toast.success("Manzil nusxalandi"); }}><Copy className="h-4 w-4" /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label="O'chirish" disabled={busy || m.used > 0} onClick={() => run(`/api/admin/media/${m.id}`, { method: "DELETE" }, "Rasm o'chirildi")}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
