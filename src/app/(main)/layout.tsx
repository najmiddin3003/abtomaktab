import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/lib/auth/session";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <AppShell
      user={
        user
          ? {
              id: user.id,
              role: user.role,
              displayName: user.displayName,
              email: user.email,
              avatarPreset: user.avatarPreset,
              avatarMediaId: user.avatarMediaId,
            }
          : null
      }
    >
      {children}
    </AppShell>
  );
}
