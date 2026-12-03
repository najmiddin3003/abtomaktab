import { json, rateLimit, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";

const MAX = 2 * 1024 * 1024;

/** Fayl turini kengaytma yoki brauzer aytgan MIME bo'yicha emas, haqiqiy baytlar (magic bytes) bo'yicha aniqlash. SVG qabul qilinmaydi (XSS xavfi). */
function sniffImage(b: Uint8Array): string | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  if (b.length > 6 && String.fromCharCode(...b.slice(0, 4)) === "GIF8") return "image/gif";
  return null;
}

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  rateLimit(req, "admin-upload", 30, 60_000);
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX + 10_000) throw Errors.badRequest("Fayl hajmi 2 MB dan oshmasligi kerak.");
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw Errors.badRequest("Fayl yuborilmadi.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw Errors.badRequest("Fayl yuborilmadi.");
  if (file.size > MAX) throw Errors.badRequest("Fayl hajmi 2 MB dan oshmasligi kerak.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) throw Errors.badRequest("Faqat PNG, JPEG, WEBP yoki GIF rasmlar qabul qilinadi.");
  const m = await prisma.mediaAsset.create({ data: { mime, size: bytes.length, data: Buffer.from(bytes), purpose: "question", uploadedById: admin.id }, select: { id: true, mime: true, size: true, createdAt: true } });
  await audit(req, admin.id, "upload", "media", m.id, null, { mime, size: m.size, name: file.name.slice(0, 120) });
  return json({ ...m, url: `/api/media/${m.id}` }, { status: 201 });
});
