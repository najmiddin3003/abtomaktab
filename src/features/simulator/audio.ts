"use client";
/**
 * Simulyator ovozlari — Web Audio API orqali real vaqtda sintez qilinadi (tashqi audio fayllarsiz):
 * dvigatel (aylanishlarga bog'liq), starter, kamar ogohlantirishi, burilish ishorasi chiqillashi,
 * eshik, signal, shinalar, atrof-muhit shovqini va imtihon bildirishnomalari.
 * O'zbekcha ovozli xabarlar /audio/uz/*.mp3 fayllaridan (espeak-ng bilan yaratilgan), ular bo'lmasa
 * brauzerning nutq sintezi orqali ijro etiladi.
 */
export type VoiceKey = "exam-start" | "exercise-done" | "exam-end" | "passed" | "failed";

export const VOICE_TEXT: Record<VoiceKey, string> = {
  "exam-start": "Imtihon boshlandi",
  "exercise-done": "Mashq yakunlandi",
  "exam-end": "Imtihon yakunlandi",
  passed: "Tabriklaymiz, imtihondan muvaffaqiyatli o‘tdingiz",
  failed: "Imtihondan o‘ta olmadingiz",
};

/** Jarima ballari uchun tayyor ovoz fayllari bor qiymatlar (boshqa qiymatlar nutq sintezi bilan aytiladi) */
export const POINT_CLIPS = [5, 20, 100] as const;

/** Raqamni o'zbekcha so'z bilan (ovoz sintezi uchun) */
export function pointsText(points: number): string {
  const words: Record<number, string> = { 5: "besh", 20: "yigirma", 100: "yuz" };
  return `${words[points] ?? points} jarima bali`;
}

/** Ovoz fayli nomlari — scripts/generate-voice.ts bilan bir xil bo'lishi shart */
export const ruleClip = (code: string) => `rule-${code.toLowerCase().replace(/_/g, "-")}`;
export const pointsClip = (points: number) => `ball-${points}`;

interface VoiceItem {
  /** public/audio/uz/<clip>.mp3; null — faqat nutq sintezi */
  clip: string | null;
  text: string;
  /** Navbatda takrorlanmasligi uchun kalit */
  tag?: string;
}

const MAX_VOICE_QUEUE = 8;

export class SimAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private engineGain!: GainNode;
  private engineOsc: OscillatorNode[] = [];
  private engineFilter!: BiquadFilterNode;
  private tireGain!: GainNode;
  private ambientGain!: GainNode;
  private hornGain!: GainNode;
  private noiseBuf!: AudioBuffer;
  private beltTimer = 0;
  private voices = new Map<string, HTMLAudioElement>();
  private voiceQueue: VoiceItem[] = [];
  private speaking = false;
  volume = 0.8;
  muted = false;
  voiceEnabled = true;

  /** Brauzer siyosati: AudioContext foydalanuvchi harakatidan keyin yaratiladi */
  start() {
    if (this.ctx || typeof window === "undefined") return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.applyVolume();

    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // Pushti shovqinga yaqin (past chastotalar ko'proq)
      last = 0.97 * last + 0.03 * (Math.random() * 2 - 1);
      d[i] = last * 6;
    }

    // Dvigatel: ikki osсillyator + shovqin, past chastota filtri
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 600;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter.connect(this.engineGain).connect(this.master);
    for (const [type, mul, g] of [["sawtooth", 1, 0.25], ["square", 0.5, 0.15], ["triangle", 2, 0.12]] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = 30 * mul;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og).connect(this.engineFilter);
      o.start();
      (o as OscillatorNode & { mul?: number }).mul = mul;
      this.engineOsc.push(o);
    }
    const en = this.noiseSource(true);
    const eng = ctx.createGain();
    eng.gain.value = 0.05;
    en.connect(eng).connect(this.engineFilter);

    // Shinalar shovqini
    this.tireGain = ctx.createGain();
    this.tireGain.gain.value = 0;
    const tf = ctx.createBiquadFilter();
    tf.type = "bandpass";
    tf.frequency.value = 900;
    tf.Q.value = 0.8;
    this.noiseSource(true).connect(tf).connect(this.tireGain).connect(this.master);

    // Atrof-muhit (shamol)
    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.035;
    const af = ctx.createBiquadFilter();
    af.type = "lowpass";
    af.frequency.value = 400;
    this.noiseSource(true).connect(af).connect(this.ambientGain).connect(this.master);

    // Signal (klakson)
    this.hornGain = ctx.createGain();
    this.hornGain.gain.value = 0;
    for (const f of [415, 494]) {
      const o = ctx.createOscillator();
      o.type = "square";
      o.frequency.value = f;
      const hg = ctx.createGain();
      hg.gain.value = 0.08;
      o.connect(hg).connect(this.hornGain);
      o.start();
    }
    const hf = ctx.createBiquadFilter();
    hf.type = "lowpass";
    hf.frequency.value = 2200;
    this.hornGain.disconnect();
    this.hornGain.connect(hf).connect(this.master);

    // O'zbekcha ovozli xabarlar
    for (const k of Object.keys(VOICE_TEXT)) this.clip(k);
    for (const p of POINT_CLIPS) this.clip(pointsClip(p));
  }

  private clip(name: string): HTMLAudioElement {
    let a = this.voices.get(name);
    if (!a) {
      a = new Audio(`/audio/uz/${name}.mp3`);
      a.preload = "auto";
      this.voices.set(name, a);
    }
    return a;
  }

  /** Qoidalar ovozini oldindan yuklash (imtihon boshlanishida) */
  preloadRules(codes: string[]) {
    if (!this.ctx) return;
    for (const c of codes) this.clip(ruleClip(c));
  }

  private noiseSource(loop: boolean) {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = loop;
    s.start();
    return s;
  }

  applyVolume() {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }

  setVolume(v: number, muted: boolean, voice: boolean) {
    this.volume = Math.max(0, Math.min(1, v));
    this.muted = muted;
    this.voiceEnabled = voice;
    this.applyVolume();
    for (const a of this.voices.values()) a.volume = muted ? 0 : this.volume;
  }

  /** Har kadrda: dvigatel aylanishlari, yuklama va shinalar */
  update(p: { engineOn: boolean; rpm: number; throttle: number; speed: number; skid: number; horn: boolean; beltWarn: boolean; dt: number }) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    // 4 silindrli dvigatel: yonish chastotasi = rpm/60*2
    const f = Math.max(20, (p.rpm / 60) * 2);
    for (const o of this.engineOsc) o.frequency.setTargetAtTime(f * ((o as OscillatorNode & { mul?: number }).mul ?? 1), t, 0.03);
    this.engineFilter.frequency.setTargetAtTime(350 + p.throttle * 1400 + p.rpm * 0.12, t, 0.05);
    this.engineGain.gain.setTargetAtTime(p.engineOn ? 0.16 + p.throttle * 0.18 : 0, t, p.engineOn ? 0.08 : 0.25);
    this.tireGain.gain.setTargetAtTime(Math.min(0.25, p.speed * 0.006 + p.skid * 0.35), t, 0.1);
    this.hornGain.gain.setTargetAtTime(p.horn ? 1 : 0, t, 0.01);
    if (p.beltWarn) {
      this.beltTimer -= p.dt;
      if (this.beltTimer <= 0) {
        this.beep(1050, 0.18, 0.12);
        this.beltTimer = 1;
      }
    } else this.beltTimer = 0;
  }

  beep(freq: number, dur: number, gain = 0.15, type: OscillatorType = "sine") {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(gain, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(this.master);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  }

  /** Burilish ishorasi rele ovozi */
  tick(on: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = on ? 2500 : 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);
    s.connect(f).connect(g).connect(this.master);
    s.start(ctx.currentTime, Math.random());
    s.stop(ctx.currentTime + 0.03);
  }

  /** Starter + dvigatel ishga tushishi */
  starter() {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(14, ctx.currentTime);
    o.frequency.linearRampToValueAtTime(22, ctx.currentTime + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.25, ctx.currentTime + 0.05);
    g.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.8);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 500;
    o.connect(f).connect(g).connect(this.master);
    o.start();
    o.stop(ctx.currentTime + 0.85);
  }

  door(open: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(open ? 180 : 120, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    o.connect(g).connect(this.master);
    o.start();
    o.stop(ctx.currentTime + 0.3);
    this.tick(true);
  }

  click() {
    this.tick(false);
  }

  /** Imtihon bildirishnomalari */
  chime(kind: "info" | "error" | "success") {
    if (kind === "error") {
      this.beep(220, 0.35, 0.2, "square");
      setTimeout(() => this.beep(180, 0.4, 0.2, "square"), 180);
    } else if (kind === "success") {
      this.beep(660, 0.25, 0.15);
      setTimeout(() => this.beep(880, 0.35, 0.15), 160);
      setTimeout(() => this.beep(1320, 0.5, 0.12), 320);
    } else {
      this.beep(880, 0.2, 0.12);
      setTimeout(() => this.beep(1175, 0.3, 0.1), 140);
    }
  }

  /** O'zbekcha ovozli xabar (navbat bilan, bir-birining ustiga tushmaydi) */
  say(key: VoiceKey) {
    this.enqueue([{ clip: key, text: VOICE_TEXT[key], tag: key }]);
  }

  /**
   * Aniq qoidabuzarlikni aytadi: «Xavfsizlik kamari taqilmagan. Yuz jarima bali».
   * Bir xil qoida navbatda turgan bo'lsa qayta qo'shilmaydi.
   */
  sayViolation(code: string, title: string, points: number) {
    const items: VoiceItem[] = [{ clip: ruleClip(code), text: title, tag: `rule:${code}` }];
    if (points > 0) {
      items.push({ clip: (POINT_CLIPS as readonly number[]).includes(points) ? pointsClip(points) : null, text: pointsText(points) });
    }
    this.enqueue(items);
  }

  private enqueue(items: VoiceItem[]) {
    if (!this.voiceEnabled || this.muted) return;
    const tag = items[0]?.tag;
    if (tag && this.voiceQueue.some((q) => q.tag === tag)) return;
    // Juda ko'p xato birdan bo'lsa — eskilari tashlab yuboriladi, eng so'nggilari aytiladi
    while (this.voiceQueue.length + items.length > MAX_VOICE_QUEUE && this.voiceQueue.length) this.voiceQueue.shift();
    this.voiceQueue.push(...items);
    if (!this.speaking) this.next();
  }

  private next() {
    const item = this.voiceQueue.shift();
    if (!item) {
      this.speaking = false;
      return;
    }
    this.speaking = true;
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      setTimeout(() => this.next(), 120);
    };
    const a = item.clip && typeof Audio !== "undefined" ? this.clip(item.clip) : null;
    if (a && !a.error) {
      a.currentTime = 0;
      a.volume = this.volume;
      a.onended = done;
      let fellBack = false;
      const fallback = () => {
        if (fellBack || finished) return;
        fellBack = true;
        this.speakFallback(item.text, done);
      };
      a.onerror = fallback;
      a.play().catch(fallback);
    } else this.speakFallback(item.text, done);
  }

  private speakFallback(text: string, done: () => void) {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "uz-UZ";
      u.volume = this.volume;
      u.onend = done;
      u.onerror = done;
      speechSynthesis.speak(u);
    } catch {
      done();
    }
  }

  dispose() {
    this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.engineOsc = [];
  }
}
