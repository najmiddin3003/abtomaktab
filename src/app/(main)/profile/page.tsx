import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { ProfileForms } from "@/features/profile/profile-forms";

export const metadata: Metadata = { title: "Profil va sozlamalar" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  const [profile, settings] = user
    ? await Promise.all([prisma.profile.findUnique({ where: { userId: user.id } }), prisma.userSettings.findUnique({ where: { userId: user.id } })])
    : [null, null];
  return (
    <div>
      <PageHeader eyebrow="Natijalar" title="Profil va sozlamalar" description="Platforma faqat ism (yoki taxallus) va kirish uchun elektron pochtani saqlaydi. Boshqa shaxsiy ma'lumotlar so'ralmaydi." />
      <ProfileForms
        user={user ? { role: user.role, email: user.email, createdAt: user.createdAt.toISOString() } : null}
        profile={{
          displayName: profile?.displayName ?? "",
          city: profile?.city ?? "",
          avatarPreset: profile?.avatarPreset ?? "blue",
          targetDate: profile?.targetDate ? profile.targetDate.toISOString().slice(0, 10) : "",
        }}
        settings={
          settings
            ? { locale: settings.locale, theme: settings.theme, volume: settings.volume, muted: settings.muted, voiceEnabled: settings.voiceEnabled, graphicsQuality: settings.graphicsQuality, transmission: settings.transmission, showHints: settings.showHints }
            : null
        }
      />
    </div>
  );
}
