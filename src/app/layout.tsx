import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "@fontsource-variable/manrope";
import "@fontsource-variable/inter";
import "./globals.css";
import { Providers } from "@/components/providers";
import { getLocale } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: { default: "AVTOEXAM 3D — B toifa imtihoniga tayyorgarlik", template: "%s · AVTOEXAM 3D" },
  description:
    "B toifali haydovchilik guvohnomasi imtihoniga tayyorlanish uchun mustaqil o'quv simulyatori: nazariy testlar, yo'l belgilari va 3D virtual avtodrom.",
  applicationName: "AVTOEXAM 3D",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#080C14" },
    { media: "(prefers-color-scheme: light)", color: "#F4F6FA" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const theme = (await cookies()).get("ae_theme")?.value === "light" ? "light" : "dark";
  return (
    <html lang={locale} className={theme === "dark" ? "dark" : ""} suppressHydrationWarning>
      <body className="min-h-dvh">
        <Providers locale={locale} theme={theme}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
