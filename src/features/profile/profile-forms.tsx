"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, KeyRound, Loader2, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Notice, Select } from "@/components/ui/misc";
import { Dialog, Slider, Switch } from "@/components/ui/overlay";
import { toast } from "@/components/ui/toast";
import { Avatar, AVATAR_PRESETS } from "@/components/layout/avatar";
import { useApp } from "@/components/providers";
import { useSimSettings } from "@/features/simulator/store";
import { LOCALES, type Locale } from "@/lib/i18n/dictionaries";
import { api, FetchError } from "@/lib/fetcher";
import { cn, formatDate } from "@/lib/utils";

type Settings = { locale: string; theme: string; volume: number; muted: boolean; voiceEnabled: boolean; graphicsQuality: string; transmission: string; showHints: boolean };
type ProfileIn = { displayName: string; city: string; avatarPreset: string; targetDate: string };

const errMsg = (e: unknown) => (e instanceof FetchError ? e.message : "Kutilmagan xatolik. Qayta urinib ko'ring.");

export function ProfileForms({ user, profile, settings }: { user: { role: string; email: string | null; createdAt: string } | null; profile: ProfileIn; settings: Settings | null }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ProfileCard user={user} initial={profile} />
      <SettingsCard initial={settings} />
      {user?.role === "USER" && <PasswordCard />}
      {user && <DataCard role={user.role} />}
    </div>
  );
}

function ProfileCard({ user, initial }: { user: { role: string; email: string | null; createdAt: string } | null; initial: ProfileIn }) {
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/profile", { method: "PUT", json: { displayName: p.displayName, city: p.city || null, avatarPreset: p.avatarPreset, targetDate: p.targetDate || null } });
      toast.success("Profil saqlandi");
      router.refresh();
    } catch (err) {
      toast.error("Saqlab bo'lmadi", errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-6">
      <h2 className="mb-1 text-lg font-semibold">Profil</h2>
      <p className="mb-5 text-sm text-muted">
        {user?.role === "GUEST" || !user ? "Mehmon profili — natijalar shu qurilmada saqlanadi." : `Akkaunt: ${user.email} · ${formatDate(user.createdAt, false)} dan beri`}
      </p>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={p.displayName || "?"} preset={p.avatarPreset} size={56} />
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Avatar rangi">
            {Object.entries(AVATAR_PRESETS).map(([k, v]) => (
              <button key={k} type="button" role="radio" aria-checked={p.avatarPreset === k} aria-label={k} onClick={() => setP({ ...p, avatarPreset: k })} className={cn("size-7 rounded-full ring-offset-2 ring-offset-[var(--surface)]", p.avatarPreset === k && "ring-2 ring-primary")} style={{ background: v.bg }} />
            ))}
          </div>
        </div>
        <Field label="Ism yoki taxallus">
          <Input value={p.displayName} onChange={(e) => setP({ ...p, displayName: e.target.value })} required minLength={2} maxLength={60} className="h-10" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Shahar (ixtiyoriy)">
            <Input value={p.city} onChange={(e) => setP({ ...p, city: e.target.value })} maxLength={60} className="h-10" />
          </Field>
          <Field label="Rejalashtirilgan imtihon sanasi" hint="Ixtiyoriy, faqat o'zingiz uchun">
            <Input type="date" value={p.targetDate} onChange={(e) => setP({ ...p, targetDate: e.target.value })} className="h-10" />
          </Field>
        </div>
        <div>
          <Button type="submit" disabled={busy || p.displayName.trim().length < 2}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Saqlash</Button>
        </div>
      </form>
    </Card>
  );
}

function SettingsCard({ initial }: { initial: Settings | null }) {
  const app = useApp();
  const sim = useSimSettings();
  const [s, setS] = useState<Settings>(
    initial ?? { locale: app.locale, theme: app.theme, volume: sim.volume, muted: sim.muted, voiceEnabled: sim.voice, graphicsQuality: sim.quality, transmission: sim.transmission, showHints: sim.showHints },
  );
  const [busy, setBusy] = useState(false);
  // Server sozlamalari brauzerdagi simulyator sozlamalariga qo'llanadi
  useEffect(() => {
    if (initial) sim.set({ volume: initial.volume, muted: initial.muted, voice: initial.voiceEnabled, quality: initial.graphicsQuality as never, transmission: initial.transmission as never, showHints: initial.showHints });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const save = async () => {
    setBusy(true);
    try {
      await api("/api/profile/settings", { method: "PUT", json: s });
      sim.set({ volume: s.volume, muted: s.muted, voice: s.voiceEnabled, quality: s.graphicsQuality as never, transmission: s.transmission as never, showHints: s.showHints });
      if (s.theme !== app.theme) app.setTheme(s.theme as "dark" | "light");
      if (s.locale !== app.locale) app.setLocale(s.locale as Locale);
      toast.success("Sozlamalar saqlandi");
    } catch (err) {
      toast.error("Saqlab bo'lmadi", errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  const row = "flex items-center justify-between gap-4 py-2.5";
  return (
    <Card className="p-6">
      <h2 className="mb-1 text-lg font-semibold">Sozlamalar</h2>
      <p className="mb-4 text-sm text-muted">Til, mavzu va 3D simulyator parametrlari.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Interfeys tili">
          <Select value={s.locale} onChange={(e) => setS({ ...s, locale: e.target.value })}>
            {LOCALES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </Select>
        </Field>
        <Field label="Mavzu">
          <Select value={s.theme} onChange={(e) => setS({ ...s, theme: e.target.value })}>
            <option value="dark">Qorong&apos;i</option>
            <option value="light">Yorug&apos;</option>
          </Select>
        </Field>
        <Field label="Grafika sifati">
          <Select value={s.graphicsQuality} onChange={(e) => setS({ ...s, graphicsQuality: e.target.value })}>
            <option value="low">Past (zaif qurilmalar)</option>
            <option value="medium">O&apos;rta</option>
            <option value="high">Yuqori</option>
            <option value="ultra">Maksimal</option>
          </Select>
        </Field>
        <Field label="Uzatmalar qutisi">
          <Select value={s.transmission} onChange={(e) => setS({ ...s, transmission: e.target.value })}>
            <option value="AT">Avtomat (AT)</option>
            <option value="MT">Mexanik (MT)</option>
          </Select>
        </Field>
      </div>
      <div className="mt-4 divide-y divide-border">
        <div className={row}>
          <span className="text-sm">Ovoz balandligi: {s.volume}%</span>
          <div className="w-40"><Slider value={s.volume} onValueChange={(v) => setS({ ...s, volume: v })} label="Ovoz balandligi" /></div>
        </div>
        <label className={row}><span className="text-sm">Ovozni o&apos;chirish</span><Switch checked={s.muted} onCheckedChange={(v) => setS({ ...s, muted: v })} label="Ovozni o'chirish" /></label>
        <label className={row}><span className="text-sm">Ovozli xabarlar (o&apos;zbek tilida)</span><Switch checked={s.voiceEnabled} onCheckedChange={(v) => setS({ ...s, voiceEnabled: v })} label="Ovozli xabarlar" /></label>
        <label className={row}><span className="text-sm">Mashg&apos;ulotda maslahatlar</span><Switch checked={s.showHints} onCheckedChange={(v) => setS({ ...s, showHints: v })} label="Maslahatlar" /></label>
      </div>
      <Button className="mt-4" onClick={save} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Saqlash</Button>
    </Card>
  );
}

function PasswordCard() {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/profile/password", { method: "POST", json: { current: cur, next } });
      toast.success("Parol almashtirildi", "Boshqa qurilmalardagi sessiyalar yopildi.");
      setCur("");
      setNext("");
    } catch (err) {
      toast.error("Parolni almashtirib bo'lmadi", errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-6">
      <h2 className="mb-4 text-lg font-semibold">Parolni almashtirish</h2>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Joriy parol"><Input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} className="h-10" required /></Field>
        <Field label="Yangi parol" hint="Kamida 8 belgi, harf va raqam"><Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className="h-10" required minLength={8} /></Field>
        <div><Button type="submit" disabled={busy || !cur || next.length < 8}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Almashtirish</Button></div>
      </form>
    </Card>
  );
}

function DataCard({ role }: { role: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const del = async () => {
    setBusy(true);
    try {
      await api("/api/profile", { method: "DELETE", json: { password: pw || undefined, confirm } });
      toast.success("Ma'lumotlar o'chirildi");
      router.push("/");
      router.refresh();
    } catch (err) {
      setBusy(false);
      toast.error("O'chirib bo'lmadi", errMsg(err));
    }
  };
  return (
    <Card className="p-6">
      <h2 className="mb-1 text-lg font-semibold">Ma&apos;lumotlarim</h2>
      <p className="mb-4 text-sm text-muted">Barcha natijalar, javoblar va sozlamalaringizni JSON faylga yuklab olishingiz yoki butunlay o&apos;chirishingiz mumkin.</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline"><a href="/api/profile/export"><Download className="h-4 w-4" /> Yuklab olish (JSON)</a></Button>
        {role !== "ADMIN" && <Button variant="danger" onClick={() => setOpen(true)}><Trash2 className="h-4 w-4" /> {role === "GUEST" ? "Mehmon ma'lumotlarini o'chirish" : "Akkauntni o'chirish"}</Button>}
      </div>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Ma'lumotlarni butunlay o'chirish"
        description="Barcha natijalar, imtihonlar tarixi, xatolar ro'yxati va sozlamalar qaytarib bo'lmaydigan tarzda o'chiriladi."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Bekor qilish</Button>
            <Button variant="danger" onClick={del} disabled={busy || confirm !== "O'CHIRISH" || (role === "USER" && !pw)}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} O&apos;chirish</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Notice tone="danger">Avval ma&apos;lumotlaringizni yuklab olishni tavsiya qilamiz.</Notice>
          {role === "USER" && <Field label="Parol"><Input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className="h-10" /></Field>}
          <Field label="Tasdiqlash uchun O'CHIRISH deb yozing"><Input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-10" /></Field>
        </div>
      </Dialog>
    </Card>
  );
}
