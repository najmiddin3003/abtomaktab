"use client";
import { useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Field, Input, Textarea } from "@/components/ui/misc";
import { Dialog, Switch } from "@/components/ui/overlay";
import { formatDate } from "@/lib/utils";
import { useMutation } from "./use-mutation";

type T = { id: string; slug: string; name: string; city: string; description: string; active: boolean; isDefault: boolean; version: number; config: string; sessions: number; updatedAt: string };

export function TrackManager({ tracks, template }: { tracks: T[]; template: string }) {
  const [edit, setEdit] = useState<T | null>(null);
  const { busy, run } = useMutation();
  const jsonError = useMemo(() => {
    if (!edit) return null;
    try {
      JSON.parse(edit.config);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "JSON xato";
    }
  }, [edit]);
  const save = async () => {
    if (!edit || jsonError) return;
    const body = { name: edit.name, city: edit.city || null, description: edit.description || null, active: edit.active, isDefault: edit.isDefault, config: JSON.parse(edit.config) };
    const r = await run(edit.id ? `/api/admin/tracks/${edit.id}` : "/api/admin/tracks", { method: edit.id ? "PUT" : "POST", json: edit.id ? body : { ...body, slug: edit.slug } }, "Avtodrom saqlandi");
    if (r) setEdit(null);
  };
  return (
    <div>
      <div className="mb-4"><Button onClick={() => setEdit({ id: "", slug: "", name: "", city: "", description: "", active: true, isDefault: false, version: 1, config: template, sessions: 0, updatedAt: "" })}><Plus className="h-4 w-4" /> Yangi avtodrom</Button></div>
      <div className="grid gap-4 lg:grid-cols-2">
        {tracks.map((t) => (
          <Card key={t.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-semibold">{t.name}{t.isDefault && <Badge tone="primary">Asosiy</Badge>}{!t.active && <Badge tone="neutral">Nofaol</Badge>}</div>
                <p className="mt-1 text-xs text-muted">{t.slug} · versiya {t.version} · {t.sessions} ta urinish · {formatDate(t.updatedAt)}</p>
                {t.description && <p className="mt-2 text-sm text-muted">{t.description}</p>}
              </div>
              <Button size="icon-sm" variant="ghost" aria-label="Tahrirlash" onClick={() => setEdit(t)}><Pencil className="h-4 w-4" /></Button>
            </div>
          </Card>
        ))}
      </div>
      <Dialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit?.id ? `Avtodrom: ${edit.name}` : "Yangi avtodrom"}
        description="Konfiguratsiya o'zgarsa versiya oshadi. Avvalgi urinishlar o'z konfiguratsiyasi bilan saqlangan, ularning qayta ko'rishi buzilmaydi."
        className="max-w-3xl"
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Bekor qilish</Button><Button onClick={save} disabled={busy || !!jsonError}>Tekshirish va saqlash</Button></>}
      >
        {edit && (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Nomi"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className="h-10" /></Field>
              <Field label="Slug"><Input value={edit.slug} disabled={!!edit.id} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} className="h-10 font-mono" /></Field>
              <Field label="Shahar"><Input value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })} className="h-10" /></Field>
            </div>
            <Field label="Tavsif"><Input value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} className="h-10" /></Field>
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2">Faol <Switch checked={edit.active} onCheckedChange={(v) => setEdit({ ...edit, active: v })} label="Faol" /></label>
              <label className="flex items-center gap-2">Asosiy avtodrom <Switch checked={edit.isDefault} onCheckedChange={(v) => setEdit({ ...edit, isDefault: v })} label="Asosiy" /></label>
            </div>
            <Field label="Konfiguratsiya (JSON)" error={jsonError ?? undefined}>
              <Textarea value={edit.config} onChange={(e) => setEdit({ ...edit, config: e.target.value })} rows={16} spellCheck={false} className="py-2 font-mono text-xs" />
            </Field>
          </div>
        )}
      </Dialog>
    </div>
  );
}
