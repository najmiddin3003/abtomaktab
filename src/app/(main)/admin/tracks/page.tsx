import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { DEFAULT_TRACK } from "@/features/simulator/track/default-track";
import { TrackManager } from "@/features/admin/track-manager";

export const metadata: Metadata = { title: "Avtodromlar — admin" };

export default async function AdminTracks() {
  const [tracks, used] = await Promise.all([
    prisma.drivingTrack.findMany({ orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }),
    prisma.practicalSession.groupBy({ by: ["trackId"], _count: { _all: true } }),
  ]);
  const u = new Map(used.map((x) => [x.trackId, x._count._all]));
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Avtodromlar" description="Avtodrom konfiguratsiyasi (modullar ketma-ketligi va o'lchamlari) JSON ko'rinishida tahrirlanadi va saqlashdan oldin sxema hamda haqiqiy qurish orqali tekshiriladi." />
      <TrackManager
        tracks={tracks.map((t) => ({ id: t.id, slug: t.slug, name: t.name, city: t.city ?? "", description: t.description ?? "", active: t.active, isDefault: t.isDefault, version: t.version, config: JSON.stringify(t.config, null, 2), sessions: u.get(t.id) ?? 0, updatedAt: t.updatedAt.toISOString() }))}
        template={JSON.stringify(DEFAULT_TRACK, null, 2)}
      />
    </div>
  );
}
