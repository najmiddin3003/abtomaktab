import { describe, expect, it } from "vitest";
import { buildTrack, heightAt, onRoad } from "@/features/simulator/track/builder";
import { DEFAULT_TRACK } from "@/features/simulator/track/default-track";
import { local } from "@/features/simulator/math";

const t = buildTrack(DEFAULT_TRACK);

describe("trassa quruvchisi", () => {
  it("12 ta mashqni o'z ichiga oladi", () => {
    const codes = t.modules.map((m) => m.code).filter(Boolean);
    expect(codes).toEqual(["START", "CROSSWALK", "HILL", "TURN90", "TRAFFIC_LIGHT", "SLALOM", "PARALLEL", "RAILWAY", "ACCEL", "EMERGENCY", "BOX", "FINISH"]);
  });
  it("start nuqtasi yo'l ustida", () => {
    expect(onRoad(t, t.spawn)).toBe(true);
  });
  it("modullar markaz chizig'i yo'l ustida va bir-birining ustiga tushmaydi", () => {
    for (const m of t.modules) {
      if (m.cfg.type === "TURN" || m.cfg.type === "TURN90" || m.cfg.type === "BOX") continue;
      const L = m.length;
      for (let a = 0.5; a < L; a += 2) {
        const p = local(m.frame, a, 0);
        expect(onRoad(t, p)).toBe(true);
        // boshqa (qo'shni bo'lmagan) modul poligonlari bilan kesishmasligi kerak
        const others = t.polys.filter((poly) => Math.abs(poly.module - m.index) > 1);
        const hit = others.some((poly) => {
          let inside = false;
          const pts = poly.pts;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            if (pts[i].z > p.z !== pts[j].z > p.z && p.x < ((pts[j].x - pts[i].x) * (p.z - pts[i].z)) / (pts[j].z - pts[i].z) + pts[i].x) inside = !inside;
          }
          return inside;
        });
        expect(hit, `${m.index}:${m.cfg.type} a=${a}`).toBe(false);
      }
    }
  });
  it("estakada balandligi silliq va chegaralangan", () => {
    const hill = t.modules.find((m) => m.cfg.type === "HILL")!;
    let prev = 0;
    for (let a = 0; a < hill.length; a += 0.25) {
      const p = local(hill.frame, a, 0);
      const h = heightAt(t, p.x, p.z);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(1.6 + 1e-9);
      expect(Math.abs(h - prev)).toBeLessThan(0.05);
      prev = h;
    }
    expect(prev).toBeLessThan(0.01);
  });
});
