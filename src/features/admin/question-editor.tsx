"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Field, Input, Notice, Select, Textarea } from "@/components/ui/misc";
import { Dialog, Switch } from "@/components/ui/overlay";
import { RoadSign } from "@/components/signs/road-sign";
import { toast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";
import { STATUS_LABEL } from "./question-table";
import { useMutation } from "./use-mutation";

interface Form {
  code: string;
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  category: string;
  difficulty: number;
  ruleRef: string;
  source: string;
  signCode: string;
  imageUrl: string;
  scene: string;
  animated: boolean;
  status: string;
  ticketNo: number | null;
  ticketPos: number | null;
}

export function QuestionEditor({
  id,
  initial,
  categories,
  sources,
  signs,
  media,
  reports,
  history,
  usedInExams = 0,
}: {
  id?: string;
  initial: Form;
  categories: { slug: string; nameUz: string }[];
  sources: { name: string; type: string }[];
  signs: { code: string; name: string }[];
  media: string[];
  reports: { id: string; message: string; status: string; createdAt: string }[];
  history: { id: string; action: string; actor: string; at: string }[];
  usedInExams?: number;
}) {
  const router = useRouter();
  const [f, setF] = useState<Form>(initial);
  const [del, setDel] = useState(false);
  const { busy, run } = useMutation();
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    let scene: Record<string, unknown> | null = null;
    if (f.scene.trim()) {
      try {
        scene = JSON.parse(f.scene);
      } catch {
        toast.error("Sahna JSON noto'g'ri", "Sahna maydonini tekshiring yoki bo'sh qoldiring.");
        return;
      }
    }
    const payload = {
      code: f.code.trim(),
      text: f.text,
      options: f.options.map((o) => o.trim()),
      correctIndex: f.correctIndex,
      explanation: f.explanation,
      category: f.category,
      difficulty: f.difficulty,
      ruleRef: f.ruleRef || null,
      source: f.source || null,
      signCode: f.signCode || null,
      imageUrl: f.imageUrl || null,
      scene,
      animated: f.animated,
      status: f.status,
      ticketNo: f.ticketNo || null,
      ticketPos: f.ticketPos || null,
    };
    const r = await run<{ id: string }>(id ? `/api/admin/questions/${id}` : "/api/admin/questions", { method: id ? "PUT" : "POST", json: payload }, "Savol saqlandi");
    if (r && !id) router.push(`/admin/questions/${r.id}`);
  };
  const remove = async () => {
    const r = await run<{ archived?: boolean }>(`/api/admin/questions/${id}`, { method: "DELETE" }, usedInExams ? "Savol arxivlandi" : "Savol o'chirildi");
    if (r) router.push("/admin/questions");
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
      <form onSubmit={save} className="flex flex-col gap-5">
        <Card className="flex flex-col gap-4 p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Kod" hint="Lotin harflari, raqamlar, - _ ."><Input value={f.code} onChange={(e) => set("code", e.target.value)} required maxLength={32} className="h-10 font-mono" /></Field>
            <Field label="Mavzu">
              <Select value={f.category} onChange={(e) => set("category", e.target.value)}>
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.nameUz}</option>)}
              </Select>
            </Field>
            <Field label="Qiyinlik">
              <Select value={f.difficulty} onChange={(e) => set("difficulty", Number(e.target.value))}>
                <option value={1}>Oson</option><option value={2}>O&apos;rta</option><option value={3}>Qiyin</option>
              </Select>
            </Field>
          </div>
          <Field label="Savol matni"><Textarea value={f.text} onChange={(e) => set("text", e.target.value)} required rows={3} maxLength={2000} className="py-2" /></Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium">Javob variantlari (to&apos;g&apos;risini belgilang)</legend>
            {f.options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="radio" name="correct" checked={f.correctIndex === i} onChange={() => set("correctIndex", i)} aria-label={`${i + 1}-variant to'g'ri`} className="size-4 accent-[var(--success)]" />
                <Input value={o} onChange={(e) => set("options", f.options.map((x, j) => (j === i ? e.target.value : x)))} required maxLength={500} className={`h-10 ${f.correctIndex === i ? "border-success" : ""}`} placeholder={`${i + 1}-variant`} />
                <Button type="button" size="icon-sm" variant="ghost" disabled={f.options.length <= 2} aria-label="Variantni olib tashlash" onClick={() => setF((p) => ({ ...p, options: p.options.filter((_, j) => j !== i), correctIndex: p.correctIndex === i ? 0 : p.correctIndex > i ? p.correctIndex - 1 : p.correctIndex }))}><Minus className="h-4 w-4" /></Button>
              </div>
            ))}
            {f.options.length < 5 && <Button type="button" size="sm" variant="ghost" className="self-start" onClick={() => set("options", [...f.options, ""])}><Plus className="h-4 w-4" /> Variant qo&apos;shish</Button>}
          </fieldset>
          <Field label="Izoh (javobdan keyin ko'rsatiladi)"><Textarea value={f.explanation} onChange={(e) => set("explanation", e.target.value)} required rows={4} maxLength={4000} className="py-2" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="YHQ havolasi (bo'lim yoki band)"><Input value={f.ruleRef} onChange={(e) => set("ruleRef", e.target.value)} maxLength={200} className="h-10" /></Field>
            <Field label="Manba">
              <Select value={f.source} onChange={(e) => set("source", e.target.value)}>
                <option value="">— ko&apos;rsatilmagan —</option>
                {sources.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </Select>
            </Field>
          </div>
        </Card>

        <Card className="flex flex-col gap-4 p-6">
          <h2 className="font-semibold">Vizual material</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Yo'l belgisi">
              <Select value={f.signCode} onChange={(e) => set("signCode", e.target.value)}>
                <option value="">— yo&apos;q —</option>
                {signs.map((s) => <option key={s.code} value={s.code}>{s.code} — {s.name}</option>)}
              </Select>
            </Field>
            <Field label="Rasm" hint="«Rasmlar» bo'limida yuklangan rasm">
              <Select value={f.imageUrl} onChange={(e) => set("imageUrl", e.target.value)}>
                <option value="">— yo&apos;q —</option>
                {f.imageUrl && !media.includes(f.imageUrl) && <option value={f.imageUrl}>{f.imageUrl}</option>}
                {media.map((m) => <option key={m} value={m}>{m.split("/").pop()}</option>)}
              </Select>
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {f.signCode && <RoadSign code={f.signCode} size={80} />}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {f.imageUrl && <img src={f.imageUrl} alt="Savol rasmi" className="h-24 rounded-lg border border-border object-contain" />}
          </div>
          <Field label="Chorraha sahnasi (JSON, ixtiyoriy)" hint="Sahna sxemasi: layout, vehicles, signals... Bo'sh qoldirilsa sahna ko'rsatilmaydi.">
            <Textarea value={f.scene} onChange={(e) => set("scene", e.target.value)} rows={5} className="py-2 font-mono text-xs" spellCheck={false} />
          </Field>
          <label className="flex items-center justify-between gap-3 text-sm">Sahna animatsiyasi<Switch checked={f.animated} onCheckedChange={(v) => set("animated", v)} label="Animatsiya" /></label>
        </Card>

        <Card className="flex flex-col gap-4 p-6">
          <h2 className="font-semibold">Holat va bilet</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Holat">
              <Select value={f.status} onChange={(e) => set("status", e.target.value)}>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </Select>
            </Field>
            <Field label="Bilet raqami"><Input type="number" min={1} max={500} value={f.ticketNo ?? ""} onChange={(e) => set("ticketNo", e.target.value ? Number(e.target.value) : null)} className="h-10" /></Field>
            <Field label="Biletdagi o'rni"><Input type="number" min={1} max={50} value={f.ticketPos ?? ""} onChange={(e) => set("ticketPos", e.target.value ? Number(e.target.value) : null)} className="h-10" /></Field>
          </div>
          {f.status === "APPROVED" && initial.status !== "APPROVED" && (
            <Notice tone="warning">Tasdiqlashdan oldin savol matni, to&apos;g&apos;ri javob va YHQ havolasi amaldagi rasmiy matn bilan solishtirilganiga ishonch hosil qiling.</Notice>
          )}
        </Card>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Saqlash</Button>
          {id && <Button type="button" variant="danger" onClick={() => setDel(true)} disabled={busy}><Trash2 className="h-4 w-4" /> {usedInExams ? "Arxivlash" : "O'chirish"}</Button>}
        </div>
      </form>

      <aside className="flex flex-col gap-5">
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Foydalanuvchi xabarlari</h2>
          {reports.length === 0 ? <p className="text-sm text-muted">Xabarlar yo&apos;q.</p> : (
            <ul className="space-y-3 text-sm">
              {reports.map((r) => (
                <li key={r.id}>
                  <div className="mb-1 flex items-center justify-between gap-2"><Badge tone={r.status === "OPEN" ? "danger" : "neutral"}>{r.status === "OPEN" ? "Ochiq" : r.status === "RESOLVED" ? "Hal qilingan" : "Rad etilgan"}</Badge><span className="text-xs text-muted">{formatDate(r.createdAt)}</span></div>
                  <p className="whitespace-pre-wrap break-words">{r.message}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">O&apos;zgarishlar tarixi</h2>
          {history.length === 0 ? <p className="text-sm text-muted">Admin panel orqali o&apos;zgartirilmagan.</p> : (
            <ul className="space-y-2 text-xs">
              {history.map((h) => <li key={h.id} className="flex justify-between gap-2"><b>{h.action}</b><span className="text-muted">{h.actor} · {formatDate(h.at)}</span></li>)}
            </ul>
          )}
          {usedInExams > 0 && <p className="mt-3 text-xs text-muted">Bu savol {usedInExams} ta imtihon javobida ishlatilgan — o&apos;chirish o&apos;rniga arxivlanadi.</p>}
        </Card>
      </aside>

      <Dialog open={del} onOpenChange={setDel} title={usedInExams ? "Savolni arxivlash" : "Savolni o'chirish"} description={usedInExams ? "Savol imtihon tarixida ishlatilgani uchun arxivlanadi va imtihonlarga kirmaydi." : "Savol butunlay o'chiriladi."} footer={<><Button variant="ghost" onClick={() => setDel(false)}>Bekor qilish</Button><Button variant="danger" onClick={remove} disabled={busy}>Tasdiqlayman</Button></>} />
    </div>
  );
}
