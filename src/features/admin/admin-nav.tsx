"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Umumiy" },
  { href: "/admin/questions", label: "Savollar" },
  { href: "/admin/import", label: "Import / eksport" },
  { href: "/admin/media", label: "Rasmlar" },
  { href: "/admin/catalog", label: "Mavzular va manbalar" },
  { href: "/admin/settings", label: "Imtihon sozlamalari" },
  { href: "/admin/tracks", label: "Avtodromlar" },
  { href: "/admin/users", label: "Foydalanuvchilar" },
  { href: "/admin/reports", label: "Xabarlar" },
  { href: "/admin/audit", label: "Audit jurnali" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Administrator bo'limlari" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-border px-1 pb-px scrollbar-thin">
      {ITEMS.map((i) => {
        const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={cn("-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium", active ? "border-primary text-fg" : "border-transparent text-muted hover:text-fg")}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
