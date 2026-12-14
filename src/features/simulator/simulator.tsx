"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { AlertTriangle, ArrowLeft, Bot, Camera, CheckCircle2, Expand, Loader2, Pause, Play, RotateCcw, Volume2, VolumeX, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Kbd, Notice, Select, Skeleton } from "@/components/ui/misc";
import { Dialog, Slider, Switch } from "@/components/ui/overlay";
import { api, FetchError } from "@/lib/fetcher";
import { cn, formatMs } from "@/lib/utils";
import type { PracticalConfig, PracticalModeT, PracticalSessionStart } from "@/lib/practical/types";
import { SimAudio } from "./audio";
import { CONTROLS_HELP, KEYMAP } from "./input";
import { SimCore } from "./sim-core";
import type { WorldState } from "./exam-engine";
import { CAMERA_LABELS, useHud, useSimSettings, type CameraMode, type Quality } from "./store";
import { buildTrack, exerciseList, type BuiltTrack } from "./track/builder";
import { EXERCISE_TITLES } from "./track/types";
import { createCarVisual, preloadCarModel, type CarVisual } from "./scene/car-model";
import { CAR_MODEL_CREDIT } from "./credits";
import { DRIVER_FOV, SimScene, type HeadLook } from "./scene/sim-scene";
import { DEFAULT_VEHICLE, getVehicleSpec, isVehicleId, VEHICLE_IDS, VEHICLES, type VehicleId } from "./vehicles";
import { AutopilotPanel, CameraBadge, Cluster, ExercisePanel, Feed, FpsBadge, HealthPanel, Minimap, SpeedLimitBadge, StopOverlay, type FeedItem } from "./ui/hud";
import { TouchControls } from "./ui/touch-controls";
import { HShifter } from "./ui/h-shifter";
import type { LeverGear } from "./gearbox";

const ALL_CAMERAS: CameraMode[] = ["first", "third", "top", "free", "mirrorLeft", "mirrorRight", "rear"];
const MODE_TITLE: Record<PracticalModeT, string> = {
  TRAINING: "Erkin mashg'ulot",
  EXERCISE: "Alohida mashq",
  EXAM: "Amaliy imtihon (virtual)",
  FULL: "To'liq imtihon — amaliy qism",
};
const DPR: Record<Quality, [number, number]> = { low: [0.75, 1], medium: [1, 1.25], high: [1, 1.75], ultra: [1, 2] };
const PENDING_PREFIX = "avtoexam-pending-practical:";

type Stage = "briefing" | "loading" | "running" | "finished";
interface Run {
  session: PracticalSessionStart;
  track: BuiltTrack;
}
interface SubmitState {
  state: "idle" | "sending" | "done" | "error";
  error?: string;
  passed?: boolean | null;
  penaltyTotal?: number;
  issues?: string[];
}

function safeStorage<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

export function Simulator({ mode, exerciseCode, fullExamId, backHref }: { mode: PracticalModeT; exerciseCode?: string; fullExamId?: string; backHref: string }) {
  const examMode = mode === "EXAM" || mode === "FULL";
  const [stage, setStage] = useState<Stage>("briefing");
  const [config, setConfig] = useState<PracticalConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [paused, setPaused] = useState(false);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [submit, setSubmit] = useState<SubmitState>({ state: "idle" });
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [touch, setTouch] = useState(false);
  const [dprScale, setDprScale] = useState(1);
  const [exitOpen, setExitOpen] = useState(false);
  const settings = useSimSettings();
  const camera = useHud((s) => s.camera);
  const botOn = useHud((s) => s.bot !== null);
  const hudGear = useHud((s) => s.gear);
  const leverGear: LeverGear = hudGear === "R" ? "R" : /^[1-5]$/.test(hudGear) ? (Number(hudGear) as 1) : "N";
  // Ekrandagi dastak: uzatma simulyator qoidalari bo'yicha (mufta bosilmasa — kirmaydi)
  const shiftByLever = useCallback((g: LeverGear) => {
    const c = coreRef.current;
    if (!c || c.autopilot) return false;
    c.action(g === "N" ? "gearN" : g === "R" ? "gearR" : (`gear${g}` as "gear1"));
    const ok = String(c.car.gear) === String(g);
    if (ok) useHud.getState().set({ gear: c.gear });
    return ok;
  }, []);

  const coreRef = useRef<SimCore | null>(null);
  const visualRef = useRef<CarVisual>(createCarVisual());
  const worldRef = useRef<WorldState>({ lights: {}, railway: {}, pedestrians: {}, emergency: { shown: false, module: null } });
  const head = useRef<HeadLook>({ yaw: 0, pitch: -0.06, fov: DRIVER_FOV.initial });
  const audioRef = useRef<SimAudio | null>(null);
  const pausedRef = useRef(false);
  const finishedRef = useRef(false);
  const abortedRef = useRef(false);
  const hudTimer = useRef(0);
  const fpsRef = useRef({ frames: 0, t: 0, fps: 0 });
  const feedId = useRef(0);
  pausedRef.current = paused || stage !== "running";

  const allowedCameras = useMemo<CameraMode[]>(() => (examMode && run ? (run.session.settings.examCameras as CameraMode[]) : ALL_CAMERAS), [examMode, run]);

  // --- WebGL, sensorli ekran, sozlamalar yuklanishi ---
  useEffect(() => {
    const c = document.createElement("canvas");
    setWebgl(!!(c.getContext("webgl2") || c.getContext("webgl")));
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    // 3D avtomobil modeli brifing vaqtida oldindan yuklanadi (yuklanmasa protsedural model ishlatiladi)
    preloadCarModel();
  }, []);

  const loadConfig = useCallback(async () => {
    setConfigError(null);
    try {
      setConfig(await api<PracticalConfig>("/api/practical/config"));
    } catch (e) {
      setConfigError(e instanceof FetchError ? e.message : "Sozlamalarni yuklab bo'lmadi.");
    }
  }, []);
  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  // Oldin yuborilmay qolgan natijalarni qayta yuborish (internet uzilgan bo'lsa)
  useEffect(() => {
    const keys = safeStorage(() => Object.keys(localStorage).filter((k) => k.startsWith(PENDING_PREFIX))) ?? [];
    for (const k of keys) {
      const id = k.slice(PENDING_PREFIX.length);
      const body = safeStorage(() => localStorage.getItem(k));
      if (!body) continue;
      api(`/api/practical/sessions/${id}/finish`, { method: "POST", body, headers: { "content-type": "application/json" } })
        .then(() => {
          safeStorage(() => localStorage.removeItem(k));
          pushFeed("success", "Oldingi yuborilmagan amaliy natija serverga saqlandi.");
        })
        .catch((e) => {
          if (e instanceof FetchError && e.status >= 400 && e.status < 500 && e.status !== 429) safeStorage(() => localStorage.removeItem(k));
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    audioRef.current?.setVolume(settings.volume / 100, settings.muted, settings.voice);
  }, [settings.volume, settings.muted, settings.voice]);

  useEffect(
    () => () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    },
    [],
  );

  const pushFeed = useCallback((tone: FeedItem["tone"], text: string, ttl = 4500) => {
    const id = ++feedId.current;
    setFeed((f) => [...f.slice(-2), { id, tone, text }]);
    setTimeout(() => setFeed((f) => f.filter((i) => i.id !== id)), ttl);
  }, []);

  // --- Boshlash ---
  const start = useCallback(async () => {
    setStartError(null);
    setStage("loading");
    if (!audioRef.current) {
      const a = new SimAudio();
      a.start();
      audioRef.current = a;
    }
    audioRef.current.setVolume(settings.volume / 100, settings.muted, settings.voice);
    try {
      const s = await api<PracticalSessionStart>("/api/practical/sessions", { method: "POST", json: { mode, exerciseCode, transmission: settings.transmission, vehicle: isVehicleId(settings.vehicle) ? settings.vehicle : DEFAULT_VEHICLE, fullExamId } });
      const track = buildTrack(s.track.config);
      audioRef.current?.preloadRules(s.penalties.map((p) => p.code));
      const exerciseModule = s.exerciseCode ? track.modules.find((m) => m.code === s.exerciseCode)?.index : undefined;
      coreRef.current = new SimCore(track, {
        mode,
        transmission: s.transmission,
        vehicle: s.vehicle,
        penalties: s.penalties.map((p) => ({ code: p.code, titleUz: p.titleUz, points: p.points, severity: p.severity })),
        failThreshold: s.settings.failThreshold,
        grossErrorEndsExam: s.settings.grossErrorEndsExam,
        durationMs: mode === "TRAINING" ? 4 * 3600_000 : mode === "EXERCISE" ? 15 * 60_000 : s.settings.durationMinutes * 60_000,
        speedLimitKmh: s.settings.speedLimitKmh,
        exerciseModule,
        seed: s.seed,
      });
      finishedRef.current = false;
      abortedRef.current = false;
      head.current = { yaw: 0, pitch: -0.06, fov: DRIVER_FOV.initial };
      const cams = examMode ? (s.settings.examCameras as CameraMode[]) : ALL_CAMERAS;
      useHud.getState().set({ camera: cams.includes("first") ? "first" : cams[0], finished: false, passed: null, totalExercises: coreRef.current.engine.exercises.length, completed: 0, penalty: 0, timeMs: 0, world: null, health: { total: 100, parts: { engine: 100, transmission: 100, brakes: 100, body: 100 } } });
      setSubmit({ state: "idle" });
      setRun({ session: s, track });
      setPaused(false);
      setStage("running");
      if (mode === "EXERCISE") pushFeed("info", "Dvigatel ishlayapti, kamar taqilgan. Qo'l tormozini tushiring (Space) va uzatmani tanlang.", 7000);
      else pushFeed("info", "Kamarni taqing (B), dvigatelni yurgizing (tormozni bosib turib I), qo'l tormozini tushiring (Space).", 8000);
    } catch (e) {
      setStartError(e instanceof FetchError ? e.message : "Simulyatorni ishga tushirib bo'lmadi.");
      setStage("briefing");
    }
  }, [mode, exerciseCode, fullExamId, settings.transmission, settings.vehicle, settings.volume, settings.muted, settings.voice, examMode, pushFeed]);

  // --- Natijani serverga yuborish ---
  const sendResult = useCallback(async () => {
    const core = coreRef.current;
    if (!core || !run) return;
    const e = core.engine;
    const payload = {
      durationMs: Math.round(core.t),
      reason: (e.finishReason ?? "").slice(0, 120),
      aborted: abortedRef.current,
      events: e.events.slice(0, 300).map((ev) => ({ code: ev.code, exerciseCode: ev.exerciseCode, module: ev.module, tMs: Math.round(ev.tMs), x: Math.round(ev.x * 100) / 100, z: Math.round(ev.z * 100) / 100, message: ev.message?.slice(0, 200) })),
      exercises: e.exercises.map((x) => ({ code: x.code, module: x.module, status: x.status, startedAtMs: x.startedAtMs === null ? null : Math.round(x.startedAtMs), finishedAtMs: x.finishedAtMs === null ? null : Math.round(x.finishedAtMs) })),
      replay: core.replay,
      health: core.health.snapshot(),
      autopilot: core.autopilotUsed,
    };
    const body = JSON.stringify(payload);
    const key = PENDING_PREFIX + run.session.id;
    safeStorage(() => localStorage.setItem(key, body));
    setSubmit({ state: "sending" });
    try {
      const r = await api<{ passed: boolean | null; penaltyTotal: number; issues: string[] }>(`/api/practical/sessions/${run.session.id}/finish`, { method: "POST", body, headers: { "content-type": "application/json" } });
      safeStorage(() => localStorage.removeItem(key));
      setSubmit({ state: "done", passed: r.passed, penaltyTotal: r.penaltyTotal, issues: r.issues ?? [] });
    } catch (err) {
      const msg = err instanceof FetchError ? err.message : "Natijani yuborib bo'lmadi.";
      if (err instanceof FetchError && err.status >= 400 && err.status < 500 && err.status !== 429) safeStorage(() => localStorage.removeItem(key));
      setSubmit({ state: "error", error: msg });
    }
  }, [run]);

  const onFinished = useCallback(() => {
    setStage("finished");
    setPaused(false);
    void sendResult();
  }, [sendResult]);

  // --- Har kadr: ovoz, HUD, bildirishnomalar ---
  const onFrame = useCallback(
    (dt: number) => {
      const core = coreRef.current;
      const audio = audioRef.current;
      if (!core) return;
      const f = fpsRef.current;
      f.frames++;
      f.t += dt;
      if (f.t >= 1) {
        f.fps = Math.round(f.frames / f.t);
        f.frames = 0;
        f.t = 0;
      }
      const isPaused = pausedRef.current;
      if (audio) {
        audio.update({ engineOn: core.car.engineOn && !isPaused, rpm: core.car.rpm, throttle: core.input.throttle, speed: Math.abs(core.car.v), skid: core.input.brake > 0.9 && Math.abs(core.car.v) > 8 ? 0.4 : 0, horn: core.horn && !isPaused, beltWarn: !isPaused && core.car.engineOn && !core.belt && Math.abs(core.car.v) > 0.5, dt });
      }
      const { hints, sounds, notices, health } = core.drain();
      if (audio) {
        for (const s of sounds) {
          if (s === "starter") audio.starter();
          else if (s === "door-open" || s === "door-close") audio.door(s === "door-open");
          else if (s === "tick-on" || s === "tick-off") audio.tick(s === "tick-on");
          else if (s === "denied") audio.beep(320, 0.12, 0.1, "square");
          else audio.click();
        }
      }
      for (const h of hints) pushFeed("warning", h);
      for (const h of core.autopilot ? [] : health) {
        audio?.beep(520, 0.12, 0.08, "triangle");
        pushFeed("warning", `Mashina holati: ${h}`, 7000);
      }
      for (const n of notices) {
        switch (n.kind) {
          case "exam-start":
            audio?.chime("info");
            audio?.say("exam-start");
            pushFeed("info", n.text);
            break;
          case "exercise-done":
            audio?.chime("success");
            audio?.say("exercise-done");
            pushFeed("success", n.text, 3000);
            break;
          case "error":
            audio?.chime("error");
            if (n.violation) audio?.sayViolation(n.violation.code, n.violation.title, n.violation.points);
            pushFeed("error", n.text, 6000);
            break;
          case "exam-end":
            audio?.say("exam-end");
            break;
          case "passed":
            audio?.chime("success");
            audio?.say("passed");
            pushFeed("success", n.text, 8000);
            break;
          case "failed":
            audio?.chime("error");
            audio?.say("failed");
            pushFeed("error", n.text, 8000);
            break;
          case "stop":
            audio?.beep(1250, 0.25, 0.25, "square");
            setTimeout(() => audio?.beep(1250, 0.25, 0.25, "square"), 300);
            break;
          default:
            audio?.chime("info");
            pushFeed("info", n.text);
        }
      }
      hudTimer.current += dt;
      if (hudTimer.current >= 0.1) {
        hudTimer.current = 0;
        const e = core.engine;
        const active = e.exercises.find((x) => x.status === "ACTIVE") ?? e.exercises.find((x) => x.status === "PENDING");
        useHud.getState().set({
          kmh: core.kmh,
          rpm: core.car.rpm,
          gear: core.gear,
          engineOn: core.car.engineOn,
          belt: core.belt,
          handbrake: core.car.handbrake,
          doorOpen: core.door,
          signal: core.signal,
          blink: core.blinkOn,
          lights: core.lights,
          wipers: core.wipers,
          timeMs: core.t,
          penalty: e.totalPenalty,
          currentExercise: active?.code ?? null,
          completed: e.exercises.filter((x) => x.status !== "PENDING" && x.status !== "ACTIVE").length,
          totalExercises: e.exercises.length,
          world: { ...e.world, emergency: { ...e.world.emergency } },
          car: { x: core.car.x, z: core.car.z, h: core.car.h },
          clutch: core.input.clutch,
          health: { total: core.health.total, parts: { ...core.health.parts } },
          bot: core.autopilot
            ? { task: core.autopilot.task, detail: core.autopilot.detail, wheelDeg: (core.car.steer * 14 * 180) / Math.PI, throttle: core.input.throttle, brake: core.input.brake, clutch: core.car.transmission === "MT" ? core.input.clutch : 0 }
            : null,
          fps: f.fps,
          finished: e.finished,
          passed: e.passed,
          events: e.events,
          exercises: e.exercises,
        });
      }
      if (core.engine.finished && !finishedRef.current) {
        finishedRef.current = true;
        setTimeout(onFinished, 0);
      }
    },
    [onFinished, pushFeed],
  );

  const cycleCamera = useCallback(() => {
    const cur = useHud.getState().camera;
    const i = allowedCameras.indexOf(cur);
    useHud.getState().set({ camera: allowedCameras[(i + 1) % allowedCameras.length] });
  }, [allowedCameras]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);

  // --- Avtopilot (faqat o'quv rejimlarida; imtihonda — yo'q) ---
  const autopilotAllowed = mode === "TRAINING" || mode === "EXERCISE";
  const toggleAutopilot = useCallback(
    (on?: boolean) => {
      const c = coreRef.current;
      if (!c || !autopilotAllowed) return;
      const next = on ?? !c.autopilot;
      c.setAutopilot(next);
      useHud.getState().set({ bot: null });
      pushFeed("info", next ? "Avtopilot yoqildi: bot o'zi boshqaradi — rul va pedallarni kuzating. Pedal yoki rulni bossangiz, boshqaruv sizga o'tadi." : "Avtopilot o'chirildi — boshqaruv sizda.", 6000);
    },
    [autopilotAllowed, pushFeed],
  );

  // --- Klaviatura ---
  useEffect(() => {
    if (stage !== "running") return;
    const setKey = (code: string, down: boolean) => {
      const c = coreRef.current;
      if (!c) return false;
      const i = c.input;
      // Avtopilot paytida pedal yoki rul tugmasi bosilsa — boshqaruv haydovchiga o'tadi
      if (down && c.autopilot && ["KeyW", "ArrowUp", "KeyS", "ArrowDown", "KeyA", "ArrowLeft", "KeyD", "ArrowRight", "ShiftLeft", "ShiftRight"].includes(code)) toggleAutopilot(false);
      switch (code) {
        case "KeyW":
        case "ArrowUp":
          i.throttleKey = down;
          return true;
        case "KeyS":
        case "ArrowDown":
          i.brakeKey = down;
          return true;
        case "KeyA":
        case "ArrowLeft":
          i.leftKey = down;
          return true;
        case "KeyD":
        case "ArrowRight":
          i.rightKey = down;
          return true;
        case "ShiftLeft":
        case "ShiftRight":
          i.clutchKey = down;
          return true;
        case "KeyH":
          c.horn = down;
          return true;
        default:
          return false;
      }
    };
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) return;
      if (setKey(e.code, true)) {
        e.preventDefault();
        return;
      }
      const a = KEYMAP[e.code];
      if (!a) return;
      e.preventDefault();
      if (e.repeat) return;
      if (a === "pause") return setPaused((p) => !p);
      if (a === "fullscreen") return toggleFullscreen();
      if (a === "camera") return cycleCamera();
      if (a === "autopilot") return toggleAutopilot();
      if (pausedRef.current) return;
      // Avtopilot ishlayotganda boshqa tugmalar (uzatma, ishora...) unga xalaqit bermaydi
      if (coreRef.current?.autopilot && a !== "horn" && a !== "lights" && a !== "wipers") return;
      coreRef.current?.action(a);
    };
    const up = (e: KeyboardEvent) => {
      if (setKey(e.code, false)) e.preventDefault();
    };
    const blur = () => {
      const c = coreRef.current;
      if (!c) return;
      Object.assign(c.input, { throttleKey: false, brakeKey: false, leftKey: false, rightKey: false, clutchKey: false });
      c.horn = false;
    };
    const vis = () => {
      if (document.hidden) {
        blur();
        setPaused(true);
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [stage, cycleCamera, toggleFullscreen, toggleAutopilot]);

  // Imtihon davomida sahifani tasodifan yopishdan himoya
  useEffect(() => {
    if (stage !== "running" || mode === "TRAINING") return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [stage, mode]);

  // --- Haydovchi boshini sichqoncha bilan burish (salon kamerasi) ---
  const drag = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (camera !== "first") return;
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || camera !== "first") return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    drag.current = { x: e.clientX, y: e.clientY };
    head.current.yaw = Math.max(-1.9, Math.min(1.9, head.current.yaw - dx * 0.004));
    head.current.pitch = Math.max(-0.7, Math.min(0.5, head.current.pitch - dy * 0.003));
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  // Sichqoncha g'ildiragi: oldinga — yaqinlashtirish (tor ko'rish burchagi), orqaga — uzoqlashtirish
  const onWheel = (e: React.WheelEvent) => {
    if (camera !== "first") return;
    const fov = head.current.fov * Math.exp(e.deltaY * 0.0012);
    head.current.fov = Math.max(DRIVER_FOV.min, Math.min(DRIVER_FOV.max, fov));
  };

  const endRun = (aborted: boolean) => {
    const core = coreRef.current;
    if (!core) return;
    abortedRef.current = aborted;
    setExitOpen(false);
    core.engine.finish(core.t, aborted ? "Imtihon to'xtatildi" : "Mashg'ulot yakunlandi");
  };

  // ======================== RENDER ========================
  if (webgl === false) {
    return (
      <CenteredCard>
        <Notice tone="danger" title="3D grafika qo'llab-quvvatlanmaydi">
          Brauzeringiz yoki qurilmangizda WebGL o&apos;chirilgan. Chrome, Edge, Firefox yoki Safari&apos;ning so&apos;nggi versiyasidan foydalaning va apparat tezlashtirishini yoqing.
        </Notice>
        <Button asChild variant="secondary" className="mt-4">
          <Link href={backHref}>
            <ArrowLeft /> Orqaga
          </Link>
        </Button>
      </CenteredCard>
    );
  }

  if (stage === "briefing" || stage === "loading") {
    return (
      <Briefing
        mode={mode}
        exerciseCode={exerciseCode}
        config={config}
        configError={configError}
        onRetry={loadConfig}
        startError={startError}
        loading={stage === "loading"}
        onStart={start}
        backHref={backHref}
      />
    );
  }

  if (!run) return null;
  const s = run.session;
  const mirrored = camera === "mirrorLeft" || camera === "mirrorRight" || camera === "rear";
  return (
    <div className="fixed inset-0 overflow-hidden bg-[#080C14] text-[#F8FAFC]">
      <div className="absolute inset-0" style={{ transform: mirrored ? "scaleX(-1)" : undefined }} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={onPointerUp} onWheel={onWheel} onDoubleClick={() => (head.current = { yaw: 0, pitch: -0.06, fov: DRIVER_FOV.initial })}>
        <Canvas shadows={settings.quality !== "low"} dpr={[DPR[settings.quality][0] * dprScale, DPR[settings.quality][1] * dprScale]} gl={{ antialias: settings.quality !== "low", powerPreference: "high-performance" }} camera={{ fov: 72, near: 0.05, far: 2500, position: [0, 2, 0] }}>
          <PerformanceMonitor onDecline={() => setDprScale((v) => Math.max(0.6, v - 0.15))} onIncline={() => setDprScale((v) => Math.min(1, v + 0.1))} />
          <Suspense fallback={null}>
            <SimScene track={run.track} coreRef={coreRef} visualRef={visualRef} worldRef={worldRef} quality={settings.quality} camera={camera} paused={paused || stage !== "running"} head={head} vehicle={getVehicleSpec(run.session.vehicle)} onFrame={onFrame} />
          </Suspense>
        </Canvas>
      </div>

      {/* HUD */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-3 top-3 flex flex-col gap-2">
          <ExercisePanel examMode={examMode} failThreshold={s.settings.failThreshold} durationMs={mode === "TRAINING" ? null : mode === "EXERCISE" ? 15 * 60_000 : s.settings.durationMinutes * 60_000} />
          <HealthPanel />
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="warning" className="pointer-events-auto">
              O&apos;quv simulyatori · {MODE_TITLE[mode]}
            </Badge>
          </div>
        </div>
        <div className="absolute right-3 top-3 flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex gap-1.5">
            {autopilotAllowed && (
              <HudButton label={botOn ? "Avtopilotni o'chirish (M)" : "Avtopilot (M)"} onClick={() => toggleAutopilot()} active={botOn}>
                <Bot />
              </HudButton>
            )}
            <HudButton label="Kamera (C)" onClick={cycleCamera}>
              <Camera />
            </HudButton>
            <HudButton label={settings.muted ? "Ovozni yoqish" : "Ovozni o'chirish"} onClick={() => settings.set({ muted: !settings.muted })}>
              {settings.muted ? <VolumeX /> : <Volume2 />}
            </HudButton>
            <HudButton label="To'liq ekran (F11)" onClick={toggleFullscreen}>
              <Expand />
            </HudButton>
            <HudButton label="Pauza (Esc)" onClick={() => setPaused(true)}>
              <Pause />
            </HudButton>
          </div>
          {!touch && <Minimap track={run.track} coreRef={coreRef} />}
          <div className="flex items-center gap-2">
            <SpeedLimitBadge limit={s.settings.speedLimitKmh} />
            <CameraBadge />
            <FpsBadge />
          </div>
        </div>
        <div className="absolute left-1/2 top-3 -translate-x-1/2">
          <Feed items={feed} />
        </div>
        <StopOverlay />
        {autopilotAllowed && (
          <div className="absolute bottom-3 right-3">
            <AutopilotPanel transmission={s.transmission} />
          </div>
        )}
        {!touch && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
            <Cluster transmission={s.transmission} />
          </div>
        )}
        {!touch && s.transmission === "MT" && (
          <div className="pointer-events-auto absolute bottom-3 left-3 rounded-2xl border border-white/10 bg-[#080C14]/70 p-1 backdrop-blur-md" title="Uzatmalar dastagi: mufta (Shift) bosilgan holda sichqoncha bilan suring">
            <HShifter gear={leverGear} onShift={shiftByLever} size={112} disabled={botOn || paused} label="Uzatmalar dastagi (simulyator)" />
          </div>
        )}
        {!touch && camera === "first" && <p className={cn("absolute left-3 max-w-56 text-[11px] leading-snug text-white/50", s.transmission === "MT" ? "bottom-[142px]" : "bottom-3")}>Atrofga qarash: sichqonchani bosib suring. Yaqinlashtirish: g&apos;ildirakni aylantiring. Qayta tiklash: ikki marta bosing.</p>}
      </div>
      {touch && stage === "running" && <TouchControls coreRef={coreRef} transmission={s.transmission} onCamera={cycleCamera} onPause={() => setPaused(true)} />}
      {touch && (
        <div className="pointer-events-none absolute bottom-[calc(env(safe-area-inset-bottom)+7.5rem)] left-1/2 -translate-x-1/2 scale-75">
          <Cluster transmission={s.transmission} />
        </div>
      )}

      {/* Pauza */}
      {paused && stage === "running" && (
        <Overlay>
          <h2 className="text-xl font-bold">Pauza</h2>
          <p className="mt-1 text-sm text-white/60">Simulyatsiya vaqti to&apos;xtatildi.</p>
          <div className="mt-5 grid gap-4">
            <div className="grid gap-1.5">
              <span className="text-xs font-medium text-white/60">Grafika sifati</span>
              <Select value={settings.quality} onChange={(e) => settings.set({ quality: e.target.value as Quality })}>
                <option value="low">Past (zaif qurilmalar)</option>
                <option value="medium">O&apos;rta</option>
                <option value="high">Yuqori</option>
                <option value="ultra">Ultra</option>
              </Select>
            </div>
            <LabeledSlider label={`Ovoz balandligi: ${settings.volume}%`} value={settings.volume} onValueChange={(v) => settings.set({ volume: v })} />
            <LabeledSwitch checked={settings.voice} onCheckedChange={(v) => settings.set({ voice: v })} label="Ovozli xabarlar" />
            {!examMode && <LabeledSwitch checked={settings.showHints} onCheckedChange={(v) => settings.set({ showHints: v })} label="Mashq maslahatlari" />}
            <div className="grid gap-1.5">
              <span className="text-xs font-medium text-white/60">Kamera</span>
              <Select value={camera} onChange={(e) => useHud.getState().set({ camera: e.target.value as CameraMode })}>
                {allowedCameras.map((c) => (
                  <option key={c} value={c}>
                    {CAMERA_LABELS[c]}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button onClick={() => setPaused(false)}>
              <Play /> Davom etish
            </Button>
            {mode === "TRAINING" || mode === "EXERCISE" ? (
              <Button variant="secondary" onClick={() => endRun(false)}>
                Yakunlash va saqlash
              </Button>
            ) : (
              <Button variant="danger" onClick={() => setExitOpen(true)}>
                Imtihonni to&apos;xtatish
              </Button>
            )}
          </div>
          <ControlsTable className="mt-6" />
        </Overlay>
      )}

      <Dialog open={exitOpen} onOpenChange={setExitOpen} title="Imtihonni to'xtatasizmi?" description="Imtihon yakunlanmagan mashqlar bilan topshirilmagan deb hisoblanadi. Natija serverga yuboriladi." footer={<><Button variant="secondary" onClick={() => setExitOpen(false)}>Bekor qilish</Button><Button variant="danger" onClick={() => endRun(true)}>To&apos;xtatish</Button></>} />

      {/* Yakun */}
      {stage === "finished" && coreRef.current && <FinishOverlay core={coreRef.current} run={run} mode={mode} submit={submit} onRetrySubmit={sendResult} onRestart={() => void start()} backHref={backHref} />}
    </div>
  );
}

function LabeledSwitch({ checked, onCheckedChange, label }: { checked: boolean; onCheckedChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} label={label} />
    </label>
  );
}

function LabeledSlider({ label, value, onValueChange }: { label: string; value: number; onValueChange: (v: number) => void }) {
  return (
    <div className="grid gap-2">
      <span className="text-xs font-medium opacity-70">{label}</span>
      <Slider value={value} onValueChange={onValueChange} label={label} />
    </div>
  );
}

function HudButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} aria-pressed={active} className={cn("grid size-9 place-items-center rounded-xl border backdrop-blur-md transition-colors [&_svg]:size-4", active ? "border-[#2563EB] bg-[#2563EB]/80 text-white hover:bg-[#2563EB]" : "border-white/10 bg-[#080C14]/75 text-white/85 hover:bg-white/15")}>
      {children}
    </button>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center overflow-y-auto bg-[#080C14]/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#111827] p-6 text-[#F8FAFC] shadow-2xl">{children}</div>
    </div>
  );
}

function CenteredCard({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto grid min-h-dvh max-w-xl place-items-center p-6"><div className="w-full">{children}</div></div>;
}

function ControlsTable({ className }: { className?: string }) {
  return (
    <div className={cn("grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2", className)}>
      {CONTROLS_HELP.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-3">
          <span className="text-muted">{v}</span>
          <Kbd>{k}</Kbd>
        </div>
      ))}
    </div>
  );
}

function Briefing({ mode, exerciseCode, config, configError, onRetry, startError, loading, onStart, backHref }: { mode: PracticalModeT; exerciseCode?: string; config: PracticalConfig | null; configError: string | null; onRetry: () => void; startError: string | null; loading: boolean; onStart: () => void; backHref: string }) {
  const settings = useSimSettings();
  const examMode = mode === "EXAM" || mode === "FULL";
  const track = useMemo(() => (config ? buildTrack(config.track.config) : null), [config]);
  const exercises = track ? exerciseList(track).filter((e) => mode !== "EXERCISE" || e.code === exerciseCode) : [];
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <Button asChild variant="ghost" size="sm">
        <Link href={backHref}>
          <ArrowLeft /> Orqaga
        </Link>
      </Button>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="rounded-2xl border border-border bg-surface p-6">
          <Badge tone="warning">Mustaqil o&apos;quv simulyatori — rasmiy imtihon emas</Badge>
          <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
            {MODE_TITLE[mode]}
            {mode === "EXERCISE" && exerciseCode && exerciseCode in EXERCISE_TITLES ? `: ${EXERCISE_TITLES[exerciseCode as keyof typeof EXERCISE_TITLES]}` : ""}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {mode === "TRAINING" && "Avtodrom bo'ylab cheklovsiz harakatlaning. Xatolar qayd etiladi va tushuntiriladi, lekin mashg'ulot vaqt bilan cheklanmagan."}
            {mode === "EXERCISE" && "Tanlangan mashqni alohida bajaring. Mashq tugagach natija va xatolar tahlili ko'rsatiladi."}
            {mode === "EXAM" && "Barcha mashqlarni ketma-ket bajaring. Natija serverda harakat yozuvi asosida qayta tekshiriladi."}
            {mode === "FULL" && "Nazariy qismdan o'tdingiz. Endi amaliy qismni bajaring. Sahifani yakunlamasdan tark etish urinishni bekor qiladi."}
          </p>
          {config && examMode && (
            <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl bg-surface-2 p-3">
                <dt className="text-xs text-muted">Vaqt</dt>
                <dd className="mt-0.5 font-semibold">{config.settings.durationMinutes} daqiqa</dd>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <dt className="text-xs text-muted">O&apos;tmaslik chegarasi</dt>
                <dd className="mt-0.5 font-semibold">{config.settings.failThreshold} ball</dd>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <dt className="text-xs text-muted">Tezlik chegarasi</dt>
                <dd className="mt-0.5 font-semibold">{config.settings.speedLimitKmh} km/soat</dd>
              </div>
            </dl>
          )}
          <div className="mt-6">
            <h2 className="text-sm font-semibold">Mashqlar ({exercises.length})</h2>
            {!config && !configError && <Skeleton className="mt-3 h-24" />}
            {configError && (
              <Notice tone="danger" title="Server bilan aloqa yo'q" className="mt-3">
                {configError}{" "}
                <button type="button" className="font-semibold underline" onClick={onRetry}>
                  Qayta urinish
                </button>
              </Notice>
            )}
            <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
              {exercises.map((e, i) => (
                <li key={e.code} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                  <span className="grid size-6 place-items-center rounded-md bg-surface-3 text-xs font-semibold tabular-nums">{i + 1}</span>
                  {EXERCISE_TITLES[e.code]}
                </li>
              ))}
            </ol>
          </div>
          {config && (
            <Notice tone="warning" className="mt-5" title="Jarima ballari haqida">
              {config.penaltySourceNote}. Rasmiy amaliy imtihon mezonlari Vazirlar Mahkamasining tegishli qarori bilan belgilanadi — rasmiy matnni lex.uz saytida tekshiring.
            </Notice>
          )}
        </div>
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-sm font-semibold">Sozlamalar</h2>
            <div className="mt-4 grid gap-4">
              <VehiclePicker value={isVehicleId(settings.vehicle) ? settings.vehicle : DEFAULT_VEHICLE} onChange={(v) => settings.set({ vehicle: v })} />
              <div className="grid gap-1.5">
                <span className="text-xs font-medium text-muted">Uzatmalar qutisi</span>
                <div className="grid grid-cols-2 gap-2">
                  {(["AT", "MT"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => settings.set({ transmission: t })} className={cn("rounded-xl border px-3 py-2 text-sm font-medium transition-colors", settings.transmission === t ? "border-primary bg-primary-soft text-fg" : "border-border hover:bg-surface-2")}>
                      {t === "AT" ? "Avtomat (AT)" : "Mexanik (MT)"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-1.5">
                <span className="text-xs font-medium text-muted">Grafika sifati</span>
                <Select value={settings.quality} onChange={(e) => settings.set({ quality: e.target.value as Quality })}>
                  <option value="low">Past (zaif qurilmalar)</option>
                  <option value="medium">O&apos;rta (tavsiya etiladi)</option>
                  <option value="high">Yuqori</option>
                  <option value="ultra">Ultra</option>
                </Select>
              </div>
              <LabeledSlider label={`Ovoz balandligi: ${settings.volume}%`} value={settings.volume} onValueChange={(v) => settings.set({ volume: v })} />
              <LabeledSwitch checked={settings.voice} onCheckedChange={(v) => settings.set({ voice: v })} label="O'zbekcha ovozli xabarlar" />
              {!examMode && <LabeledSwitch checked={settings.showHints} onCheckedChange={(v) => settings.set({ showHints: v })} label="Mashq maslahatlarini ko'rsatish" />}
            </div>
            {startError && (
              <Notice tone="danger" className="mt-4" title="Boshlab bo'lmadi">
                {startError}
              </Notice>
            )}
            <Button size="lg" className="mt-5 w-full" onClick={onStart} disabled={loading || !config}>
              {loading ? <Loader2 className="animate-spin" /> : <Play />}
              {loading ? "Yuklanmoqda…" : examMode ? "Imtihonni boshlash" : "Boshlash"}
            </Button>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-sm font-semibold">Boshqaruv</h2>
            <ControlsTable className="mt-3" />
            <p className="mt-3 text-xs text-muted">Planshet va telefonda ekrandagi rul, pedallar va tugmalar ko&apos;rsatiladi.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function FinishOverlay({ core, run, mode, submit, onRetrySubmit, onRestart, backHref }: { core: SimCore; run: Run; mode: PracticalModeT; submit: SubmitState; onRetrySubmit: () => void; onRestart: () => void; backHref: string }) {
  const e = core.engine;
  const examMode = mode === "EXAM" || mode === "FULL";
  const serverPassed = submit.state === "done" ? submit.passed : undefined;
  const passed = serverPassed !== undefined ? serverPassed : e.passed;
  const penalty = submit.state === "done" ? (submit.penaltyTotal ?? e.totalPenalty) : e.totalPenalty;
  const exerciseIncomplete = mode === "EXERCISE" && e.finishReason !== "Mashq yakunlandi";
  const statusLabel = { PASSED: "Bajarildi", FAILED: "Xato bilan", SKIPPED: "Bajarilmadi", PENDING: "Boshlanmadi", ACTIVE: "Yakunlanmadi" } as const;
  return (
    <Overlay>
      <div className="flex items-start gap-3">
        {mode === "TRAINING" ? <CheckCircle2 className="mt-1 size-7 text-[#2563EB]" /> : passed ? <CheckCircle2 className="mt-1 size-7 text-[#22C55E]" /> : <XCircle className="mt-1 size-7 text-[#EF4444]" />}
        <div>
          <h2 className="text-xl font-bold">{mode === "TRAINING" ? "Mashg'ulot yakunlandi" : passed ? (examMode ? "Imtihondan o'tdingiz" : "Mashq muvaffaqiyatli bajarildi") : examMode ? "Imtihondan o'tilmadi" : exerciseIncomplete ? "Mashq yakunlanmadi" : "Mashq xatolar bilan bajarildi"}</h2>
          <p className="mt-0.5 text-sm text-white/60">
            {e.finishReason} · {formatMs(core.t)} · {penalty} jarima balli · mashina holati {Math.round(core.health.total)}%
          </p>
        </div>
      </div>
      <div className="mt-4 rounded-xl bg-white/5 p-3 text-xs">
        {submit.state === "sending" && (
          <span className="flex items-center gap-2 text-white/70">
            <Loader2 className="size-3.5 animate-spin" /> Natija serverga yuborilmoqda va tekshirilmoqda…
          </span>
        )}
        {submit.state === "done" && (
          <span className="flex items-start gap-2 text-[#bbf7d0]">
            <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" /> Natija serverda tekshirildi va saqlandi.
            {submit.issues && submit.issues.length > 0 ? ` Eslatmalar: ${submit.issues.slice(0, 2).join("; ")}` : ""}
          </span>
        )}
        {submit.state === "error" && (
          <span className="flex flex-wrap items-center gap-2 text-[#fecaca]">
            <AlertTriangle className="size-3.5" /> {submit.error} Natija qurilmada saqlab qo&apos;yildi va keyingi safar avtomatik yuboriladi.
            <button type="button" className="font-semibold underline" onClick={onRetrySubmit}>
              Qayta yuborish
            </button>
          </span>
        )}
      </div>
      <ul className="mt-4 max-h-56 divide-y divide-white/5 overflow-y-auto rounded-xl border border-white/10 text-sm">
        {e.exercises.map((x) => (
          <li key={x.module} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="truncate">{EXERCISE_TITLES[x.code]}</span>
            <span className={cn("shrink-0 text-xs font-semibold", x.status === "PASSED" ? "text-[#22C55E]" : x.status === "FAILED" ? "text-[#F59E0B]" : "text-white/40")}>
              {statusLabel[x.status]}
              {x.penalty ? ` · ${x.penalty} b` : ""}
            </span>
          </li>
        ))}
      </ul>
      {e.events.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white/50">Qayd etilgan xatolar</h3>
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
            {e.events.map((ev, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="text-white/80">
                  {formatMs(ev.tMs)} · {ev.title}
                  {ev.message ? ` — ${ev.message}` : ""}
                </span>
                <span className="shrink-0 font-mono text-[#F59E0B]">+{ev.points}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-4 text-[11px] text-white/40">Jarima ballari simulyator o&apos;quv shkalasi bo&apos;yicha — rasmiy mezon emas. Bu natija haydovchilik guvohnomasi berish uchun asos bo&apos;lmaydi.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {submit.state === "done" && (
          <Button asChild>
            <Link href={`/results/practical/${run.session.id}`}>Batafsil tahlil va qayta ko&apos;rish</Link>
          </Button>
        )}
        {mode !== "FULL" && (
          <Button variant="secondary" onClick={onRestart}>
            <RotateCcw /> Qayta boshlash
          </Button>
        )}
        <Button asChild variant="ghost">
          <Link href={mode === "FULL" && run.session.fullExamId ? `/full-exam` : backHref}>Chiqish</Link>
        </Button>
      </div>
    </Overlay>
  );
}

export default Simulator;

const fmt = (n: number, d = 2) => n.toFixed(d).replace(".", ",");

/** O'quv avtomobilini tanlash (o'lchamlar fizikaga va server tekshiruviga ta'sir qiladi) */
function VehiclePicker({ value, onChange }: { value: VehicleId; onChange: (v: VehicleId) => void }) {
  const cur = VEHICLES[value];
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1.5 text-xs font-medium text-muted">O&apos;quv avtomobili</legend>
      <div className="grid gap-2">
        {VEHICLE_IDS.map((id) => {
          const v = VEHICLES[id];
          const on = id === value;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(id)}
              className={cn("flex items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors", on ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-2")}
            >
              <span className="size-4 shrink-0 rounded-full border border-white/30" style={{ background: v.body.color }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{v.name}</span>
                <span className="block text-xs text-muted tabular-nums">
                  {fmt(v.length)} m · baza {fmt(v.wheelbase)} m · {v.mass} kg
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">{cur.summary} Rang: {cur.body.colorName}. Logotipsiz umumiy sedan — hech qaysi real avtomobil yoki brendning nusxasi emas.</p>
      <p className="text-[11px] text-muted/80">
        3D model:{" "}
        <a href={CAR_MODEL_CREDIT.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-fg">
          «{CAR_MODEL_CREDIT.title}»
        </a>{" "}
        — {CAR_MODEL_CREDIT.author},{" "}
        <a href={CAR_MODEL_CREDIT.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-fg">
          {CAR_MODEL_CREDIT.license}
        </a>
        . O&apos;lchamlari moslashtirilgan.
      </p>
    </fieldset>
  );
}
