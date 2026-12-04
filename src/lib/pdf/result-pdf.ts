import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

/** Standart PDF shriftlari WinAnsi kodlashida — o'zbekcha belgilarni mos ko'rinishga keltiramiz */
export function pdfSafe(s: string) {
  return s
    .replace(/[ʻʼ`´]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[—–]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E -ÿ‘’]/g, "?");
}

export interface PdfSection {
  title: string;
  rows?: [string, string][];
  lines?: { text: string; tone?: "ok" | "bad" | "muted" }[];
}

export interface PdfInput {
  heading: string;
  subtitle: string;
  passed: boolean | null;
  verdict: string;
  meta: [string, string][];
  sections: PdfSection[];
  resultId: string;
}

const W = 595.28;
const H = 841.89;
const M = 48;
const COLORS = { text: rgb(0.07, 0.09, 0.15), muted: rgb(0.42, 0.45, 0.5), ok: rgb(0.09, 0.55, 0.27), bad: rgb(0.8, 0.15, 0.15), primary: rgb(0.15, 0.39, 0.92), line: rgb(0.88, 0.9, 0.93), warnBg: rgb(1, 0.96, 0.86), warn: rgb(0.55, 0.36, 0.02) };

function wrap(text: string, font: PDFFont, size: number, max: number) {
  const words = pdfSafe(text).split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(t, size) > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

export async function renderResultPdf(input: PdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(pdfSafe(input.heading));
  doc.setProducer("AVTOEXAM 3D (o'quv simulyatori)");
  doc.setCreator("AVTOEXAM 3D");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;

  const footer = (p: PDFPage) => {
    p.drawLine({ start: { x: M, y: 40 }, end: { x: W - M, y: 40 }, thickness: 0.5, color: COLORS.line });
    p.drawText(pdfSafe("AVTOEXAM 3D - mustaqil o'quv simulyatori. Rasmiy hujjat emas, haydovchilik guvohnomasi berish uchun asos bo'lmaydi."), { x: M, y: 28, size: 7.5, font, color: COLORS.muted });
    p.drawText(pdfSafe(`Natija ID: ${input.resultId}`), { x: M, y: 18, size: 7.5, font, color: COLORS.muted });
  };
  const ensure = (h: number) => {
    if (y - h < 60) {
      footer(page);
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };
  const text = (t: string, opts: { size?: number; f?: PDFFont; color?: ReturnType<typeof rgb>; indent?: number; gap?: number } = {}) => {
    const size = opts.size ?? 10;
    const f = opts.f ?? font;
    const x = M + (opts.indent ?? 0);
    for (const line of wrap(t, f, size, W - M - x)) {
      ensure(size + 4);
      page.drawText(line, { x, y: y - size, size, font: f, color: opts.color ?? COLORS.text });
      y -= size + 4;
    }
    y -= opts.gap ?? 0;
  };

  // Sarlavha
  page.drawText("AVTOEXAM 3D", { x: M, y: y - 12, size: 12, font: bold, color: COLORS.primary });
  page.drawText(pdfSafe("o'quv simulyatori"), { x: M + bold.widthOfTextAtSize("AVTOEXAM 3D", 12) + 6, y: y - 12, size: 9, font, color: COLORS.muted });
  y -= 30;
  text(input.heading, { size: 18, f: bold, gap: 2 });
  text(input.subtitle, { size: 10, color: COLORS.muted, gap: 10 });

  // Ogohlantirish bloki
  const warn = wrap("Diqqat: bu natija mustaqil o'quv simulyatorida olingan. U davlat imtihoni natijasi emas va hech qanday rasmiy kuchga ega emas. Jarima ballari 5 / 20 / 100 shkalasida hisoblangan; u rasmiy matn bilan tekshirilmagan.", font, 9, W - 2 * M - 20);
  const bh = warn.length * 13 + 14;
  page.drawRectangle({ x: M, y: y - bh, width: W - 2 * M, height: bh, color: COLORS.warnBg });
  warn.forEach((l, i) => page.drawText(l, { x: M + 10, y: y - 17 - i * 13, size: 9, font, color: COLORS.warn }));
  y -= bh + 16;

  // Hukm
  text(input.verdict, { size: 15, f: bold, color: input.passed === null ? COLORS.primary : input.passed ? COLORS.ok : COLORS.bad, gap: 6 });
  for (const [k, v] of input.meta) {
    ensure(16);
    page.drawText(pdfSafe(k), { x: M, y: y - 10, size: 10, font, color: COLORS.muted });
    page.drawText(pdfSafe(v), { x: M + 170, y: y - 10, size: 10, font: bold, color: COLORS.text });
    y -= 16;
  }
  y -= 8;

  for (const s of input.sections) {
    ensure(40);
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: COLORS.line });
    y -= 14;
    text(s.title, { size: 12, f: bold, gap: 4 });
    for (const [k, v] of s.rows ?? []) {
      const lines = wrap(k, font, 9.5, W - 2 * M - 130);
      ensure(lines.length * 13 + 2);
      lines.forEach((l, i) => page.drawText(l, { x: M, y: y - 10 - i * 13, size: 9.5, font, color: COLORS.text }));
      const vw = bold.widthOfTextAtSize(pdfSafe(v), 9.5);
      page.drawText(pdfSafe(v), { x: W - M - vw, y: y - 10, size: 9.5, font: bold, color: COLORS.text });
      y -= lines.length * 13 + 3;
    }
    for (const l of s.lines ?? []) text(l.text, { size: 9.5, color: l.tone === "ok" ? COLORS.ok : l.tone === "bad" ? COLORS.bad : l.tone === "muted" ? COLORS.muted : COLORS.text, gap: 1 });
    y -= 8;
  }
  footer(page);
  return doc.save();
}
