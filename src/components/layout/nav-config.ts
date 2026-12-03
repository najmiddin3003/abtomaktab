import {
  BarChart3,
  BookOpenText,
  Bookmark,
  Boxes,
  CarFront,
  ClipboardCheck,
  FileStack,
  Gauge,
  History,
  Home,
  LayoutDashboard,
  ListChecks,
  RotateCcw,
  Route,
  Settings,
  ShieldCheck,
  Signpost,
  Timer,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import type { DictKey } from "@/lib/i18n/dictionaries";

export interface NavItem {
  href: string;
  key: DictKey;
  icon: LucideIcon;
  match?: string;
}
export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    title: "Asosiy",
    items: [
      { href: "/", key: "nav.home", icon: Home },
      { href: "/dashboard", key: "nav.dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "Nazariy tayyorgarlik",
    items: [
      { href: "/theory/exam", key: "nav.exam", icon: Timer },
      { href: "/theory/topics", key: "nav.topics", icon: Boxes },
      { href: "/theory/tickets", key: "nav.tickets", icon: FileStack },
      { href: "/theory/marathon", key: "nav.marathon", icon: Route },
      { href: "/theory/mistakes", key: "nav.mistakes", icon: RotateCcw },
      { href: "/theory/saved", key: "nav.saved", icon: Bookmark },
    ],
  },
  {
    title: "Bilim bazasi",
    items: [
      { href: "/signs", key: "nav.signs", icon: Signpost },
      { href: "/rules", key: "nav.rules", icon: BookOpenText },
    ],
  },
  {
    title: "3D amaliyot",
    items: [
      { href: "/practical", key: "nav.training", icon: CarFront, match: "/practical$" },
      { href: "/practical/exercises", key: "nav.exercises", icon: ListChecks },
      { href: "/practical/exam", key: "nav.practicalExam", icon: Gauge },
      { href: "/full-exam", key: "nav.fullExam", icon: Trophy },
    ],
  },
  {
    title: "Natijalar",
    items: [
      { href: "/stats", key: "nav.stats", icon: BarChart3 },
      { href: "/history", key: "nav.history", icon: History },
      { href: "/profile", key: "nav.profile", icon: Settings },
    ],
  },
];

export const ADMIN_NAV: NavItem = { href: "/admin", key: "nav.admin", icon: ShieldCheck };
export const EXAM_ICON = ClipboardCheck;
