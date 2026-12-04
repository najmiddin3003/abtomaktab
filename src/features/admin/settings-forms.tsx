"use client";
import { useState } from "react";
import { Pencil, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Field, Input, Notice, Select, Textarea } from "@/components/ui/misc";
import { Dialog, Switch } from "@/components/ui/overlay";
import type { PracticalExamSettings, TheoryExamSettings } from "@/config/exam";
import { CAMERA_LABELS, type CameraMode } from "@/features/simulator/constants";
import { useMutation } from "./use-mutation";

type Penalty = { id: string; code: string; titleUz: string; description: string; points: number; severity: string; isOfficial: boolean; sourceNote: string; active: boolean };
const SEV: Record<string, { l: string; t: "neutral" | "warning" | "danger" }> = { MINOR: { l: "Yengil", t: "neutral" }, MEDIUM: { l: "O'rta", t: "warning" }, GROSS: { l: "Qo'pol", t: "danger" } };

export function SettingsForms({ theory, practical, penalties }: { theory: TheoryExamSettings; practical: PracticalExamSettings; penalties: Penalty[] }) {
  const [t, setT] = useState(theory);
  const [p, setP] = useState(practical);
  const [edit, setEdit] = useState<Penalty | null>(null);
  const { busy, run } = useMutation();
  const num = (v: string) => (v === "" ? 0 : Number(v));
  const row = "flex items-center justify-between gap-3 text-sm";

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="flex flex-col gap-4 p-6">
          <h2 className="font-semibold">Nazariy imtihon</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Savollar soni"><Input type="number" min={5} max={50} value={t.questionCount} onChange={(e) => setT({ ...t, questionCount: num(e.target.value) })} className="h-10" /></Field>
            <Field label="Vaqt (daqiqa)"><Input type="number" min={1} max={120} value={t.durationMinutes} onChange={(e) => setT({ ...t, durationMinutes: num(e.target.value) })} className="h-10" /></Field>
            <Field label="Ruxsat etilgan xato"><Input type="number" min={0} max={20} value={t.maxMistakes} onChange={(e) => setT({ ...t, maxMistakes: num(e.target.value) })} className="h-10" /></Field>
          </div>
          <p className="text-xs text-muted">O&apos;tish sharti: kamida {Math.max(0, t.questionCount - t.maxMistakes)} ta to&apos;g&apos;ri javob.</p>
          <label className={row}>Asosiy imtihon faqat tasdiqlangan savollardan<Switch checked={t.requireApproved} onCheckedChange={(v) => setT({ ...t, requireApproved: v })} disabled label="Faqat tasdiqlangan" /></label>
          <label className={row}>Tasdiqlangan savollar yetishmasa o&apos;quv sinovini taklif qilish<Switch checked={t.allowEducationalFallback} onCheckedChange={(v) => setT({ ...t, allowEducationalFallback: v })} label="O'quv sinovi" /></label>
          <label className={row}>Savollarni mavzular bo&apos;yicha muvozanatlash<Switch checked={t.balanceByCategory} onCheckedChange={(v) => setT({ ...t, balanceByCategory: v })} label="Muvozanat" /></label>
          <div><Button onClick={() => run("/api/admin/settings", { method: "PUT", json: { theory: t } }, "Nazariy imtihon sozlamalari saqlandi")} disabled={busy}><Save className="h-4 w-4" /> Saqlash</Button></div>
        </Card>

        <Card className="flex flex-col gap-4 p-6">
          <h2 className="font-semibold">Amaliy imtihon (3D simulyator)</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vaqt (daqiqa)"><Input type="number" min={5} max={90} value={p.durationMinutes} onChange={(e) => setP({ ...p, durationMinutes: num(e.target.value) })} className="h-10" /></Field>
            <Field label="O'tmaslik chegarasi (ball)" hint="Shu ballga yetilsa — o'tmadi"><Input type="number" min={1} max={1000} value={p.failThreshold} onChange={(e) => setP({ ...p, failThreshold: num(e.target.value) })} className="h-10" /></Field>
            <Field label="Avtodrom tezlik chegarasi (km/soat)"><Input type="number" min={5} max={90} value={p.speedLimitKmh} onChange={(e) => setP({ ...p, speedLimitKmh: num(e.target.value) })} className="h-10" /></Field>
            <Field label="To'liq imtihon: amaliy qism muddati (soat)"><Input type="number" min={1} max={168} value={p.fullExamWindowHours} onChange={(e) => setP({ ...p, fullExamWindowHours: num(e.target.value) })} className="h-10" /></Field>
          </div>
          <label className={row}>Qo&apos;pol xato imtihonni darhol yakunlaydi<Switch checked={p.grossErrorEndsExam} onCheckedChange={(v) => setP({ ...p, grossErrorEndsExam: v })} label="Qo'pol xato" /></label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Imtihonda ruxsat etilgan kameralar</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CAMERA_LABELS) as CameraMode[]).map((c) => {
                const on = p.examCameras.includes(c);
                return (
                  <button key={c} type="button" aria-pressed={on} onClick={() => setP({ ...p, examCameras: on ? p.examCameras.filter((x) => x !== c) : [...p.examCameras, c] })} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${on ? "border-primary bg-primary-soft text-primary" : "border-border text-muted"}`}>
                    {CAMERA_LABELS[c]}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div><Button onClick={() => run("/api/admin/settings", { method: "PUT", json: { practical: p } }, "Amaliy imtihon sozlamalari saqlandi")} disabled={busy || !p.examCameras.length}><Save className="h-4 w-4" /> Saqlash</Button></div>
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="mb-1 font-semibold">Simulyator jarima ballari</h2>
        <Notice tone="warning" className="mb-4 mt-2">Bu ballar o&apos;quv shkalasi. «Rasmiy» belgisi faqat amaldagi normativ hujjatdagi aniq band ko&apos;rsatilganda qo&apos;yiladi.</Notice>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-border text-left text-xs text-muted"><th className="p-2">Kod</th><th className="p-2">Xato</th><th className="p-2">Daraja</th><th className="p-2">Ball</th><th className="p-2">Holat</th><th className="p-2" /></tr></thead>
            <tbody>
              {penalties.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="p-2 font-mono text-xs">{r.code}</td>
                  <td className="p-2">{r.titleUz}</td>
                  <td className="p-2"><Badge tone={SEV[r.severity].t}>{SEV[r.severity].l}</Badge></td>
                  <td className="p-2 font-semibold tabular-nums">{r.points}</td>
                  <td className="p-2 text-xs">{r.active ? (r.isOfficial ? "Rasmiy" : "Tekshirilmagan") : <span className="text-muted">O&apos;chirilgan</span>}</td>
                  <td className="p-2 text-right"><Button size="icon-sm" variant="ghost" aria-label="Tahrirlash" onClick={() => setEdit(r)}><Pencil className="h-4 w-4" /></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit ? `Jarima: ${edit.code}` : ""}
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Bekor qilish</Button><Button disabled={busy} onClick={async () => { if (!edit) return; const { id, code: _c, ...body } = edit; if (await run(`/api/admin/penalties/${id}`, { method: "PUT", json: body }, "Jarima qoidasi saqlandi")) setEdit(null); }}>Saqlash</Button></>}
      >
        {edit && (
          <div className="grid gap-3">
            <Field label="Nomi"><Input value={edit.titleUz} onChange={(e) => setEdit({ ...edit, titleUz: e.target.value })} className="h-10" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ball"><Input type="number" min={0} max={100} value={edit.points} onChange={(e) => setEdit({ ...edit, points: num(e.target.value) })} className="h-10" /></Field>
              <Field label="Daraja"><Select value={edit.severity} onChange={(e) => setEdit({ ...edit, severity: e.target.value })}>{Object.entries(SEV).map(([k, v]) => <option key={k} value={k}>{v.l}</option>)}</Select></Field>
            </div>
            <Field label="Tavsif"><Textarea value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} rows={2} className="py-2" /></Field>
            <Field label="Manba (hujjat va band)" hint="Rasmiy deb belgilash uchun majburiy"><Input value={edit.sourceNote} onChange={(e) => setEdit({ ...edit, sourceNote: e.target.value })} className="h-10" /></Field>
            <label className="flex items-center justify-between text-sm">Rasmiy normaga asoslangan<Switch checked={edit.isOfficial} onCheckedChange={(v) => setEdit({ ...edit, isOfficial: v })} label="Rasmiy" /></label>
            <label className="flex items-center justify-between text-sm">Faol<Switch checked={edit.active} onCheckedChange={(v) => setEdit({ ...edit, active: v })} label="Faol" /></label>
          </div>
        )}
      </Dialog>
    </div>
  );
}
