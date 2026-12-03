"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardDescription } from "@/components/ui/card";
import { Field, Input, Notice } from "@/components/ui/misc";
import { api, FetchError } from "@/lib/fetcher";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    const fd = new FormData(e.currentTarget);
    const payload = Object.fromEntries(fd.entries());
    setLoading(true);
    try {
      await api(`/api/auth/${mode}`, { method: "POST", json: payload });
      const next = params.get("next");
      router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof FetchError) {
        setError(err.message);
        if (Array.isArray(err.details)) {
          const fe: Record<string, string> = {};
          for (const d of err.details as { path: string; message: string }[]) fe[d.path] = d.message;
          setFieldErrors(fe);
        }
      } else setError("Kutilmagan xatolik.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader>
          <h1 className="text-xl font-semibold leading-tight">{mode === "login" ? "Tizimga kirish" : "Ro'yxatdan o'tish"}</h1>
          <CardDescription>
            {mode === "login"
              ? "Mehmon sifatida ishlagan natijalaringiz akkauntingizga avtomatik ko'chiriladi."
              : "Faqat ism, elektron pochta va parol so'raladi. Mehmon rejimidagi natijalaringiz saqlanib qoladi."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
            {mode === "register" && (
              <Field label="Ism" error={fieldErrors.displayName}>
                <Input name="displayName" autoComplete="name" required minLength={2} maxLength={60} />
              </Field>
            )}
            <Field label="Elektron pochta" error={fieldErrors.email}>
              <Input name="email" type="email" autoComplete="email" required />
            </Field>
            <Field label="Parol" error={fieldErrors.password} hint={mode === "register" ? "Kamida 8 belgi, harf va raqam" : undefined}>
              <Input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required />
            </Field>
            {error && <Notice tone="danger">{error}</Notice>}
            <Button type="submit" size="lg" disabled={loading}>
              {loading && <Loader2 className="animate-spin" />}
              {mode === "login" ? "Kirish" : "Akkaunt yaratish"}
            </Button>
            <p className="text-center text-sm text-muted">
              {mode === "login" ? (
                <>
                  Akkauntingiz yo&apos;qmi? <Link className="font-semibold text-primary" href="/register">Ro&apos;yxatdan o&apos;tish</Link>
                </>
              ) : (
                <>
                  Akkauntingiz bormi? <Link className="font-semibold text-primary" href="/login">Kirish</Link>
                </>
              )}
            </p>
          </form>
        </CardContent>
      </Card>
      <p className="mt-4 text-center text-xs text-muted">Ro&apos;yxatdan o&apos;tmasdan ham barcha mashqlardan mehmon sifatida foydalanish mumkin.</p>
    </div>
  );
}
