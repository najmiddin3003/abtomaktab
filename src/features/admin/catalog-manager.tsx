"use client";
import { useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Field, Input, Select, Textarea } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlay";
import { useMutation } from "./use-mutation";

type Cat = { id: string; slug: string; nameUz: string; nameRu: string; nameEn: string; nameKaa: string; description: string; icon: string; order: number; questions: number };
type Src = { id: string; name: string; type: string; url: string; license: string; description: string; questions: number };

const emptyCat: Cat = { id: "", slug: "", nameUz: "", nameRu: "", nameEn: "", nameKaa: "", description: "", icon: "", order: 0, questions: 0 };
const emptySrc: Src = { id: "", name: "", type: "EDUCATIONAL", url: "", license: "", description: "", questions: 0 };
const TYPE: Record<string, string> = { OFFICIAL: "Rasmiy", EDUCATIONAL: "O'quv (mustaqil)", IMPORTED: "Import qilingan" };

export function CatalogManager({ categories, sources }: { categories: Cat[]; sources: Src[] }) {
  const [cat, setCat] = useState<Cat | null>(null);
  const [src, setSrc] = useState<Src | null>(null);
  const { busy, run } = useMutation();

  const saveCat = async () => {
    if (!cat) return;
    const { id, questions: _q, ...body } = cat;
    const r = await run(id ? `/api/admin/categories/${id}` : "/api/admin/categories", { method: id ? "PUT" : "POST", json: body }, "Mavzu saqlandi");
    if (r) setCat(null);
  };
  const saveSrc = async () => {
    if (!src) return;
    const { id, questions: _q, ...body } = src;
    const r = await run(id ? `/api/admin/sources/${id}` : "/api/admin/sources", { method: id ? "PUT" : "POST", json: body }, "Manba saqlandi");
    if (r) setSrc(null);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Mavzular ({categories.length})</h2><Button size="sm" onClick={() => setCat({ ...emptyCat, order: categories.length + 1 })}><Plus className="h-4 w-4" /> Qo&apos;shish</Button></div>
        <ul className="divide-y divide-border text-sm">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0"><div className="font-medium">{c.order}. {c.nameUz}</div><div className="truncate text-xs text-muted">{c.slug} · {c.questions} ta savol</div></div>
              <div className="flex shrink-0 gap-1">
                <Button size="icon-sm" variant="ghost" aria-label="Tahrirlash" onClick={() => setCat(c)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="O'chirish" disabled={busy || c.questions > 0} title={c.questions ? "Mavzuda savollar bor" : undefined} onClick={() => run(`/api/admin/categories/${c.id}`, { method: "DELETE" }, "Mavzu o'chirildi")}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Manbalar ({sources.length})</h2><Button size="sm" onClick={() => setSrc({ ...emptySrc })}><Plus className="h-4 w-4" /> Qo&apos;shish</Button></div>
        <ul className="divide-y divide-border text-sm">
          {sources.map((s) => (
            <li key={s.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 font-medium">{s.name}<Badge tone={s.type === "OFFICIAL" ? "success" : s.type === "IMPORTED" ? "warning" : "neutral"}>{TYPE[s.type]}</Badge></div>
                <div className="text-xs text-muted">{s.questions} ta savol{s.license ? ` · ${s.license}` : ""}</div>
                {s.url && <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">{s.url.replace("https://", "")}<ExternalLink className="h-3 w-3" /></a>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="icon-sm" variant="ghost" aria-label="Tahrirlash" onClick={() => setSrc(s)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="O'chirish" disabled={busy || s.questions > 0} onClick={() => run(`/api/admin/sources/${s.id}`, { method: "DELETE" }, "Manba o'chirildi")}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Dialog open={!!cat} onOpenChange={(o) => !o && setCat(null)} title={cat?.id ? "Mavzuni tahrirlash" : "Yangi mavzu"} footer={<><Button variant="ghost" onClick={() => setCat(null)}>Bekor qilish</Button><Button onClick={saveCat} disabled={busy}>Saqlash</Button></>}>
        {cat && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Slug"><Input value={cat.slug} onChange={(e) => setCat({ ...cat, slug: e.target.value })} className="h-10 font-mono" /></Field>
            <Field label="Tartib raqami"><Input type="number" min={0} value={cat.order} onChange={(e) => setCat({ ...cat, order: Number(e.target.value) })} className="h-10" /></Field>
            <Field label="Nomi (o'zbekcha)" className="sm:col-span-2"><Input value={cat.nameUz} onChange={(e) => setCat({ ...cat, nameUz: e.target.value })} className="h-10" /></Field>
            <Field label="Ruscha"><Input value={cat.nameRu} onChange={(e) => setCat({ ...cat, nameRu: e.target.value })} className="h-10" /></Field>
            <Field label="Inglizcha"><Input value={cat.nameEn} onChange={(e) => setCat({ ...cat, nameEn: e.target.value })} className="h-10" /></Field>
            <Field label="Qoraqalpoqcha"><Input value={cat.nameKaa} onChange={(e) => setCat({ ...cat, nameKaa: e.target.value })} className="h-10" /></Field>
            <Field label="Ikonka (Lucide nomi)"><Input value={cat.icon} onChange={(e) => setCat({ ...cat, icon: e.target.value })} className="h-10" /></Field>
            <Field label="Tavsif" className="sm:col-span-2"><Textarea value={cat.description} onChange={(e) => setCat({ ...cat, description: e.target.value })} rows={2} className="py-2" /></Field>
          </div>
        )}
      </Dialog>

      <Dialog open={!!src} onOpenChange={(o) => !o && setSrc(null)} title={src?.id ? "Manbani tahrirlash" : "Yangi manba"} footer={<><Button variant="ghost" onClick={() => setSrc(null)}>Bekor qilish</Button><Button onClick={saveSrc} disabled={busy}>Saqlash</Button></>}>
        {src && (
          <div className="grid gap-3">
            <Field label="Nomi"><Input value={src.name} onChange={(e) => setSrc({ ...src, name: e.target.value })} className="h-10" /></Field>
            <Field label="Turi" hint="«Rasmiy» — faqat qonuniy foydalanish mumkin bo'lgan rasmiy baza uchun.">
              <Select value={src.type} onChange={(e) => setSrc({ ...src, type: e.target.value })}>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            </Field>
            <Field label="Havola (https://)"><Input value={src.url} onChange={(e) => setSrc({ ...src, url: e.target.value })} className="h-10" /></Field>
            <Field label="Litsenziya / foydalanish sharti"><Input value={src.license} onChange={(e) => setSrc({ ...src, license: e.target.value })} className="h-10" /></Field>
            <Field label="Tavsif"><Textarea value={src.description} onChange={(e) => setSrc({ ...src, description: e.target.value })} rows={3} className="py-2" /></Field>
          </div>
        )}
      </Dialog>
    </div>
  );
}
