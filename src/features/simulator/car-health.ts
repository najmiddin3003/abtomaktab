import { gearRatio, type VehicleState } from "./vehicle";

/**
 * Avtomobil "sog'lig'i" (%) — o'quv ko'rsatkichi: noto'g'ri boshqaruv uzellarni qanday yeyishini ko'rsatadi.
 * Imtihon jarima ballariga ta'sir qilmaydi (rasmiy mezon emas), faqat ogohlantiradi va natijada ko'rsatiladi.
 *
 * Qiymatlar real fizikaning soddalashtirilgan modeli: maqsad — odatlarni o'rgatish (muftani yarim bosib
 * ushlamaslik, dvigatelni "qizil zona"gacha aylantirmaslik, qo'l tormozi bilan yurmaslik va h.k.).
 */
export type HealthPart = "engine" | "transmission" | "brakes" | "body";

export const HEALTH_PARTS: Record<HealthPart, { title: string; weight: number }> = {
  engine: { title: "Dvigatel", weight: 0.35 },
  transmission: { title: "Mufta va uzatmalar qutisi", weight: 0.25 },
  brakes: { title: "Tormozlar", weight: 0.15 },
  body: { title: "Kuzov va shinalar", weight: 0.25 },
};

export interface HealthSnapshot {
  total: number;
  parts: Record<HealthPart, number>;
  /** Har bir sabab bo'yicha yo'qotilgan foiz (natija sahifasi uchun) */
  causes: { code: HealthCause; lost: number }[];
}

export type HealthCause =
  | "CLUTCH_SLIP"
  | "CLUTCH_HELD"
  | "STALL"
  | "OVER_REV"
  | "BAD_DOWNSHIFT"
  | "LUGGING"
  | "REVVING_IDLE"
  | "AT_BRAKE_STALL"
  | "HANDBRAKE_DRIVE"
  | "HARSH_BRAKE"
  | "COLLISION"
  | "CONE";

export const HEALTH_CAUSES: Record<HealthCause, { part: HealthPart; title: string; advice: string }> = {
  CLUTCH_SLIP: { part: "transmission", title: "Mufta sirpandi (yarim bosilgan holda uzoq ushlandi)", advice: "Muftani yarim holatda uzoq ushlamang: qo'zg'alishda silliq, lekin tez qo'yib yuboring." },
  CLUTCH_HELD: { part: "transmission", title: "To'xtab turganda mufta uzoq bosib turildi", advice: "Uzoq to'xtaganda N ga o'ting va muftani qo'yib yuboring — ajratish podshipnigi yeyilmaydi." },
  STALL: { part: "engine", title: "Dvigatel o'chib qoldi", advice: "To'xtashdan oldin muftani bosing, qo'zg'alishda biroz gaz bering." },
  OVER_REV: { part: "engine", title: "Dvigatel qizil zonagacha aylantirildi", advice: "Aylanishlar 5000 dan oshmasin — yuqoriroq uzatmaga o'ting." },
  BAD_DOWNSHIFT: { part: "transmission", title: "Tezlikka mos bo'lmagan past uzatma yoqildi", advice: "Past uzatmaga tezlikni pasaytirib o'ting (1-uzatma ~15 km/soatgacha)." },
  LUGGING: { part: "engine", title: "Past aylanishda katta yuk (dvigatel 'bo'g'ildi')", advice: "Aylanish 1200 dan past bo'lsa, gaz bosish o'rniga pastroq uzatmaga o'ting." },
  REVVING_IDLE: { part: "engine", title: "Joyida dvigatel keskin aylantirildi", advice: "Joyida gazni oxirigacha bosmang." },
  AT_BRAKE_STALL: { part: "transmission", title: "Tormoz va gaz birga bosildi (avtomat quti qiziydi)", advice: "Avtomatda tormoz va gazni bir vaqtda bosmang." },
  HANDBRAKE_DRIVE: { part: "brakes", title: "Qo'l tormozi ko'tarilgan holda yurildi", advice: "Qo'zg'alishdan oldin qo'l tormozini tushiring (Space)." },
  HARSH_BRAKE: { part: "brakes", title: "Katta tezlikda keskin tormoz", advice: "Oldindan sekinlashing — tormozni bosqichma-bosqich bosing." },
  COLLISION: { part: "body", title: "To'siqqa urilish", advice: "Masofani saqlang, to'siq oldida tezlikni pasaytiring." },
  CONE: { part: "body", title: "Konusga tegish", advice: "Konuslar orasidan sekin va diqqat bilan o'ting." },
};

export interface HealthInput {
  car: VehicleState;
  /** Pedallar (0..1) */
  throttle: number;
  brake: number;
  clutch: number;
}

const COOLDOWN_MS = 9000;
/** Uzluksiz sabab bo'yicha ogohlantirish chegarasi (uzel foizi) */
const WARN_AT = 0.6;
/** Bir martalik hodisalar — darhol ogohlantiriladi */
const INSTANT = new Set<HealthCause>(["STALL", "COLLISION", "CONE", "BAD_DOWNSHIFT"]);

export class CarHealth {
  readonly parts: Record<HealthPart, number> = { engine: 100, transmission: 100, brakes: 100, body: 100 };
  private readonly lost = new Map<HealthCause, number>();
  private readonly lastWarn = new Map<HealthCause, number>();
  private readonly pending = new Map<HealthCause, number>();
  private readonly lastDamage = new Map<HealthCause, number>();
  /** O'qilmagan ogohlantirishlar (UI uchun) */
  private warnings: string[] = [];
  private warnedCauses: HealthCause[] = [];
  private clutchHeldMs = 0;
  private revvingMs = 0;
  private cones = 0;

  get total(): number {
    let t = 0;
    for (const [k, p] of Object.entries(HEALTH_PARTS) as [HealthPart, (typeof HEALTH_PARTS)[HealthPart]][]) t += this.parts[k] * p.weight;
    return Math.max(0, Math.min(100, t));
  }

  /**
   * Zarar: `amount` — shu uzelning foizi. Uzluksiz sabablar (sirpanish, qizil zona...) bo'yicha ogohlantirish
   * zarar sezilarli yig'ilganda beriladi — oddiy qo'zg'alishdagi qisqa sirpanish ogohlantirmaydi.
   */
  damage(cause: HealthCause, amount: number, tMs: number) {
    if (amount <= 0) return;
    const part = HEALTH_CAUSES[cause].part;
    const before = this.parts[part];
    this.parts[part] = Math.max(0, before - amount);
    this.lost.set(cause, (this.lost.get(cause) ?? 0) + (before - this.parts[part]) * HEALTH_PARTS[part].weight);
    // Yig'ilish: 3 s dan ortiq tanaffus bo'lsa — qaytadan (alohida qisqa holatlar qo'shilib ketmasin)
    const lastT = this.lastDamage.get(cause);
    this.lastDamage.set(cause, tMs);
    const pending = (lastT !== undefined && tMs - lastT > 3000 ? 0 : (this.pending.get(cause) ?? 0)) + amount;
    this.pending.set(cause, pending);
    if (!INSTANT.has(cause) && pending < WARN_AT) return;
    this.pending.set(cause, 0);
    const last = this.lastWarn.get(cause);
    if (last === undefined || tMs - last > COOLDOWN_MS) {
      this.lastWarn.set(cause, tMs);
      this.warnings.push(`${HEALTH_CAUSES[cause].title}. ${HEALTH_CAUSES[cause].advice}`);
      this.warnedCauses.push(cause);
    }
  }

  /**
   * Bitta fizika qadamidan keyin chaqiriladi.
   */
  step(dt: number, tMs: number, x: HealthInput) {
    const c = x.car;
    const CAR = c.spec;
    const speed = Math.abs(c.v);
    const ms = dt * 1000;

    if (c.stalledNow) this.damage("STALL", 2, tMs);

    if (c.engineOn) {
      // Qizil zona
      if (c.rpm > CAR.maxRpm * 0.88) this.damage("OVER_REV", 4 * dt, tMs);

      if (c.transmission === "MT") {
        const ratio = gearRatio(c);
        const engaged = 1 - x.clutch;
        if (ratio !== 0) {
          const coupled = Math.abs((c.v / CAR.wheelRadius) * (60 / (2 * Math.PI)) * ratio * CAR.finalDrive);
          // Mufta sirpanishi: yarim bosilgan, dvigatel va g'ildirak aylanishlari farqli
          if (engaged > 0.1 && engaged < 0.92) {
            const half = 4 * engaged * (1 - engaged);
            const slip = Math.min(1, Math.abs(c.rpm - coupled) / Math.max(c.rpm, 1));
            // Yeyilish uzatilayotgan quvvatga bog'liq: kam gaz bilan sekin sirpantirish (parkovka) — deyarli zararsiz
            this.damage("CLUTCH_SLIP", 0.9 * half * slip * (c.rpm / 2000) * (x.throttle + 0.05) * dt, tMs);
          }
          // Noto'g'ri past uzatma: ulanganda dvigatel chegaradan oshib aylanadi
          if (engaged > 0.5 && coupled > CAR.maxRpm * 1.02) this.damage("BAD_DOWNSHIFT", 6 * dt * Math.min(3, coupled / CAR.maxRpm), tMs);
          // Past aylanishda katta gaz (yuqori uzatmada "bo'g'ilish")
          if (engaged > 0.9 && c.rpm < 1150 && x.throttle > 0.6 && speed > 1) this.damage("LUGGING", 0.6 * dt, tMs);
          // To'xtab turib, uzatmada muftani to'liq bosib turish
          if (x.clutch > 0.9 && speed < 0.3) {
            this.clutchHeldMs += ms;
            if (this.clutchHeldMs > 10_000) this.damage("CLUTCH_HELD", 0.06 * dt, tMs);
          } else this.clutchHeldMs = 0;
        } else this.clutchHeldMs = 0;
      } else if ((c.gear === "D" || c.gear === "R") && speed < 0.5 && x.brake > 0.3 && x.throttle > 0.5) {
        this.damage("AT_BRAKE_STALL", 0.8 * dt, tMs);
      }

      // Joyida (neytral/P yoki mufta bosilgan) gazni oxirigacha bosish
      if (speed < 0.5 && x.throttle > 0.85 && c.rpm > 4200) {
        this.revvingMs += ms;
        if (this.revvingMs > 1500) this.damage("REVVING_IDLE", 0.5 * dt, tMs);
      } else this.revvingMs = 0;
    } else {
      this.clutchHeldMs = 0;
      this.revvingMs = 0;
    }

    // Qo'l tormozi ko'tarilgan holda gaz berib yurish (ozgina siljish ham kolodkalarni qizdiradi)
    if (c.handbrake && speed > 0.5 && (x.throttle > 0.2 || speed > 1.5)) this.damage("HANDBRAKE_DRIVE", 1.2 * dt, tMs);
    if (x.brake > 0.9 && speed > 14) this.damage("HARSH_BRAKE", 0.25 * dt, tMs);

  }

  /** To'siqqa urilish: `speed` — urilish yo'nalishidagi tezlik (m/s) */
  collision(speed: number, tMs: number) {
    if (speed < 0.3) return;
    this.damage("COLLISION", speed < 1 ? 1 : 3 + speed * 3.6 * 0.6, tMs);
  }

  /** Konuslar sonini kuzatish (Rapier fizikasi aniqlaydi) */
  setCones(n: number, tMs: number) {
    if (n > this.cones) this.damage("CONE", 1.5 * (n - this.cones), tMs);
    this.cones = n;
  }

  drainWarnings(): string[] {
    const w = this.warnings;
    this.warnings = [];
    return w;
  }

  /** Ogohlantirish berilgan sabablar (kodlar) — mashq trenajori xatolarni shu bo'yicha qayd etadi */
  drainCauses(): HealthCause[] {
    const c = this.warnedCauses;
    this.warnedCauses = [];
    return c;
  }

  snapshot(): HealthSnapshot {
    const r = (v: number) => Math.round(v * 10) / 10;
    return {
      total: r(this.total),
      parts: { engine: r(this.parts.engine), transmission: r(this.parts.transmission), brakes: r(this.parts.brakes), body: r(this.parts.body) },
      causes: [...this.lost.entries()].filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1]).map(([code, lost]) => ({ code, lost: r(lost) })),
    };
  }
}
