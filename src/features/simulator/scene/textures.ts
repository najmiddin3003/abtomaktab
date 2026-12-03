"use client";
import * as THREE from "three";
import { signSvg } from "@/data/signs";

/** Protsedural teksturalar — tashqi rasm fayllarisiz, kanvasda yaratiladi va keshlanadi. */
const cache = new Map<string, THREE.Texture>();

function canvasTex(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, repeat = 1, anisotropy = 4) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = anisotropy;
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

function noise(g: CanvasRenderingContext2D, s: number, base: [number, number, number], spread: number, count: number, alpha = 0.5) {
  g.fillStyle = `rgb(${base.join(",")})`;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < count; i++) {
    const v = (Math.random() - 0.5) * spread;
    g.fillStyle = `rgba(${base[0] + v},${base[1] + v},${base[2] + v},${alpha})`;
    const r = Math.random() * 2 + 0.5;
    g.fillRect(Math.random() * s, Math.random() * s, r, r);
  }
}

export function asphaltTexture(q: "low" | "medium" | "high" | "ultra") {
  const size = q === "low" ? 256 : q === "medium" ? 512 : 1024;
  return canvasTex(`asphalt-${size}`, size, (g, s) => {
    noise(g, s, [58, 60, 64], 40, s * s * 0.25, 0.6);
    // Yoriqlar va dog'lar
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = `rgba(30,30,32,${0.15 + Math.random() * 0.2})`;
      g.lineWidth = Math.random() * 1.5 + 0.5;
      g.beginPath();
      let x = Math.random() * s;
      let y = Math.random() * s;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (Math.random() - 0.5) * 40;
        y += (Math.random() - 0.5) * 40;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 10; i++) {
      g.fillStyle = `rgba(40,40,44,${Math.random() * 0.25})`;
      g.beginPath();
      g.ellipse(Math.random() * s, Math.random() * s, Math.random() * 40 + 10, Math.random() * 25 + 8, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }, 1, q === "low" ? 1 : 8);
}

export function grassTexture(q: "low" | "medium" | "high" | "ultra") {
  const size = q === "low" ? 256 : 512;
  return canvasTex(`grass-${size}`, size, (g, s) => {
    noise(g, s, [70, 104, 52], 50, s * s * 0.5, 0.7);
    for (let i = 0; i < s * 3; i++) {
      g.strokeStyle = `rgba(${60 + Math.random() * 40},${100 + Math.random() * 50},${40 + Math.random() * 20},0.6)`;
      g.beginPath();
      const x = Math.random() * s;
      const y = Math.random() * s;
      g.moveTo(x, y);
      g.lineTo(x + (Math.random() - 0.5) * 3, y - Math.random() * 6);
      g.stroke();
    }
  });
}

export function concreteTexture() {
  return canvasTex("concrete", 256, (g, s) => {
    noise(g, s, [168, 166, 160], 30, s * s * 0.3, 0.5);
    g.strokeStyle = "rgba(110,110,105,0.5)";
    g.lineWidth = 2;
    for (let i = 0; i <= s; i += s / 4) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, s);
      g.stroke();
    }
  });
}

export function buildingTexture() {
  return canvasTex("building", 512, (g, s) => {
    g.fillStyle = "#d8d4cb";
    g.fillRect(0, 0, s, s);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 8; col++) {
        const x = 20 + col * 62;
        const y = 40 + row * 120;
        g.fillStyle = "#3b4a5c";
        g.fillRect(x, y, 44, 70);
        g.fillStyle = "rgba(180,210,240,0.35)";
        g.fillRect(x + 3, y + 3, 18, 64);
      }
    }
  });
}

/** Yo'l belgisini SVG'dan tekstura sifatida yuklash */
export function signTexture(code: string, value?: number) {
  const key = `sign-${code}-${value ?? ""}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const svg = signSvg(code, value, 256);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

/** Matnli yozuv (masalan, START, FINISH, AVTODROM) */
export function labelTexture(text: string, opts: { bg?: string; fg?: string; w?: number; h?: number; font?: number } = {}) {
  const key = `label-${text}-${opts.bg}-${opts.fg}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = opts.w ?? 512;
  c.height = opts.h ?? 128;
  const g = c.getContext("2d")!;
  if (opts.bg) {
    g.fillStyle = opts.bg;
    g.fillRect(0, 0, c.width, c.height);
  }
  g.fillStyle = opts.fg ?? "#fff";
  g.font = `800 ${opts.font ?? 72}px Manrope, Inter, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
