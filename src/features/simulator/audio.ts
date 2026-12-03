"use client";
/**
 * Simulyator ovozlari — Web Audio API orqali real vaqtda sintez qilinadi (tashqi audio fayllarsiz):
 * dvigatel (aylanishlarga bog'liq), starter, kamar ogohlantirishi, burilish ishorasi chiqillashi,
 * eshik, signal, shinalar, atrof-muhit shovqini va imtihon bildirishnomalari.
 * O'zbekcha ovozli xabarlar /audio/uz/*.mp3 fayllaridan (espeak-ng bilan yaratilgan), ular bo'lmasa
 * brauzerning nutq sintezi orqali ijro etiladi.
 */
export type VoiceKey = "exam-start" | "exercise-done" | "error" | "exam-end" | "passed";

export const VOICE_TEXT: Record<VoiceKey, string> = {
  "exam-start": "Imtihon boshlandi",
  "exercise-done": "Mashq yakunlandi",
  error: "Xatolik qayd etildi",
  "exam-end": "Imtihon yakunlandi",
  passed: "Tabriklaymiz, imtihondan muvaffaqiyatli o‘tdingiz",
};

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
  private voices = new Map<VoiceKey, HTMLAudioElement>();
  private voiceQueue: VoiceKey[] = [];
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
    for (const k of Object.keys(VOICE_TEXT) as VoiceKey[]) {
      const a = new Audio(`/audio/uz/${k}.mp3`);
      a.preload = "auto";
      this.voices.set(k, a);
    }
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
    if (!this.voiceEnabled || this.muted) return;
    this.voiceQueue.push(key);
    if (!this.speaking) this.next();
  }

  private next() {
    const key = this.voiceQueue.shift();
    if (!key) {
      this.speaking = false;
      return;
    }
    this.speaking = true;
    const a = this.voices.get(key);
    const done = () => setTimeout(() => this.next(), 150);
    if (a) {
      a.currentTime = 0;
      a.volume = this.volume;
      a.onended = done;
      a.play().catch(() => this.speakFallback(key, done));
    } else this.speakFallback(key, done);
  }

  private speakFallback(key: VoiceKey, done: () => void) {
    try {
      const u = new SpeechSynthesisUtterance(VOICE_TEXT[key]);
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
