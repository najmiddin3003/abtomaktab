"use client";
import { useState } from "react";
import { Download, FileUp, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Field, Notice, Select } from "@/components/ui/misc";
import { Switch } from "@/components/ui/overlay";
import { toast } from "@/components/ui/toast";
import { api, FetchError } from "@/lib/fetcher";

interface Result { results: { row: number; code: string; action: string; message?: string }[]; summary: { create: number; update: number; skip: number; error: number } }

export function ImportPanel({ columns }: { columns: string[] }) {
  const [file, setFile] = useState<{ name: string; content: string; format: "json" | "csv" } | null>(null);
  const [mode, setMode] = useState<"create" | "upsert">("create");
  const [keepStatus, setKeepStatus] = useState(false);
  const [preview, setPreview] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [exp, setExp] = useState({ format: "json", status: "ALL" });

  const onFile = async (f: File | undefined) => {
    setPreview(null);
    if (!f) return setFile(null);
    if (f.size > 5_000_000) return toast.error("Fayl juda katta", "Ko'pi bilan 5 MB.");
    const format = f.name.toLowerCase().endsWith(".csv") ? "csv" : "json";
    setFile({ name: f.name, content: await f.text(), format });
  };
  const send = async (dryRun: boolean) => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await api<Result>("/api/admin/questions/import", { method: "POST", json: { format: file.format, content: file.content, mode, keepStatus, dryRun } });
      setPreview(r);
      if (!dryRun) {
        toast.success("Import yakunlandi", `Yangi: ${r.summary.create}, yangilangan: ${r.summary.update}, xato: ${r.summary.error}`);
        setFile(null);
      }
    } catch (e) {
      toast.error("Import bajarilmadi", e instanceof FetchError ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
      <Card className="p-6">
        <h2 className="mb-4 font-semibold">Import</h2>
        <label className="mb-4 flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-surface-2 p-6 text-center text-sm hover:border-primary">
          <FileUp className="h-6 w-6 text-primary" />
          <span>{file ? <b>{file.name}</b> : "JSON yoki CSV faylni tanlang"}</span>
          <span className="text-xs text-muted">Ko&apos;pi bilan 5 MB, 2000 ta savol</span>
          <input type="file" accept=".json,.csv,application/json,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <Field label="Mavjud kodlar">
            <Select value={mode} onChange={(e) => { setMode(e.target.value as "create" | "upsert"); setPreview(null); }}>
              <option value="create">O&apos;tkazib yuborish (faqat yangilar)</option>
              <option value="upsert">Yangilash</option>
            </Select>
          </Field>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 text-sm">
            <span>Fayldagi holatni saqlash<br /><span className="text-xs text-muted">O&apos;chiq bo&apos;lsa — hammasi «Tekshiruvda»</span></span>
            <Switch checked={keepStatus} onCheckedChange={(v) => { setKeepStatus(v); setPreview(null); }} label="Holatni saqlash" />
          </label>
        </div>
        {keepStatus && <Notice tone="warning" className="mb-4">Fayldagi «APPROVED» holati savollarni darhol asosiy imtihonga qo&apos;shadi. Faqat o&apos;zingiz tekshirgan zaxira nusxalar uchun yoqing.</Notice>}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!file || busy} onClick={() => send(true)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Tekshirish</Button>
          <Button disabled={!file || busy || !preview || preview.summary.create + preview.summary.update === 0} onClick={() => send(false)}><Upload className="h-4 w-4" /> Import qilish</Button>
        </div>
        {preview && (
          <div className="mt-5">
            <div className="mb-3 flex flex-wrap gap-2 text-sm">
              <Badge tone="success">Yangi: {preview.summary.create}</Badge>
              <Badge tone="primary">Yangilanadi: {preview.summary.update}</Badge>
              <Badge tone="neutral">O&apos;tkazildi: {preview.summary.skip}</Badge>
              <Badge tone="danger">Xato: {preview.summary.error}</Badge>
            </div>
            <div className="max-h-96 overflow-auto rounded-xl border border-border">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-surface"><tr className="text-left text-muted"><th className="p-2">Qator</th><th className="p-2">Kod</th><th className="p-2">Natija</th></tr></thead>
                <tbody>
                  {preview.results.map((r) => (
                    <tr key={r.row} className="border-t border-border">
                      <td className="p-2">{r.row}</td>
                      <td className="p-2 font-mono">{r.code}</td>
                      <td className={`p-2 ${r.action === "error" ? "text-danger" : ""}`}>{{ create: "yangi", update: "yangilanadi", skip: "o'tkazildi", error: "xato" }[r.action]}{r.message ? ` — ${r.message}` : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
      <div className="flex flex-col gap-5">
        <Card className="p-6">
          <h2 className="mb-4 font-semibold">Eksport</h2>
          <div className="mb-4 grid grid-cols-2 gap-3">
            <Field label="Format"><Select value={exp.format} onChange={(e) => setExp({ ...exp, format: e.target.value })}><option value="json">JSON</option><option value="csv">CSV</option></Select></Field>
            <Field label="Holat">
              <Select value={exp.status} onChange={(e) => setExp({ ...exp, status: e.target.value })}>
                <option value="ALL">Hammasi</option><option value="APPROVED">Tasdiqlangan</option><option value="REVIEW">Tekshiruvda</option><option value="DRAFT">Qoralama</option><option value="REJECTED">Rad etilgan</option><option value="ARCHIVED">Arxiv</option>
              </Select>
            </Field>
          </div>
          <Button asChild variant="outline"><a href={`/api/admin/questions/export?format=${exp.format}&status=${exp.status}`}><Download className="h-4 w-4" /> Yuklab olish</a></Button>
        </Card>
        <Card className="p-6 text-sm">
          <h2 className="mb-2 font-semibold">Fayl formati</h2>
          <p className="mb-2 text-muted">JSON: massiv yoki <code>{"{ \"questions\": [...] }"}</code>. Har bir savol: <code>code, category</code> (slug yoki nom), <code>text, options[], correctIndex</code> (0 dan), <code>explanation</code>, ixtiyoriy <code>ruleRef, source, signCode, imageUrl, status, ticketNo, ticketPos, difficulty</code>.</p>
          <p className="text-muted">CSV ustunlari (vergul yoki nuqtali vergul, UTF-8): <code className="break-all">{columns.join(", ")}</code>. <code>correct</code> — 1 dan boshlanadi.</p>
        </Card>
      </div>
    </div>
  );
}
