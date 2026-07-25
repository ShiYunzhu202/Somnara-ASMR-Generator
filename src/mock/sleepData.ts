import type { LatestTelemetry, DeviceSession } from "@/api/device";

export type SleepStageKey = "wake" | "rem" | "light" | "deep";

export const STAGE_INFO: Record<
  number,
  { key: SleepStageKey; label: string; color: string; short: string }
> = {
  0: { key: "wake", label: "清醒", color: "#e11d48", short: "醒" },
  1: { key: "rem", label: "REM", color: "#8b5cf6", short: "REM" },
  2: { key: "light", label: "浅睡", color: "#0ea5e9", short: "浅" },
  3: { key: "deep", label: "深睡", color: "#4338ca", short: "深" },
};

export interface TimelinePoint {
  ts: number;
  stage: number;
  rate: number;
  depth: number;
  ahi: number;
  brv: number;
  apnea: boolean;
  cough: boolean;
  arousal: boolean;
}

export interface SleepEvent {
  id: string;
  ts: number;
  type: "apnea" | "cough" | "arousal" | "cs";
  label: string;
  severity: "low" | "medium" | "high";
  detail: string;
}

function minutesToMs(min: number) {
  return min * 60 * 1000;
}

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/**
 * 模拟整晚分期时间轴，每 30 秒一个 epoch，共 8 小时。
 */
export function generateTimeline(baseTs = Date.now() - 8 * 60 * 60 * 1000): TimelinePoint[] {
  const epochs = (8 * 60 * 60) / 30; // 960 epochs
  const points: TimelinePoint[] = [];

  const stageAtProgress = (p: number): number => {
    if (p < 0.05) return 0; // 入睡
    if (p < 0.15) return 2;
    if (p < 0.35) return 3;
    if (p < 0.45) return 2;
    if (p < 0.65) return 1;
    if (p < 0.78) return 3;
    if (p < 0.88) return 2;
    return 0; // 早晨清醒
  };

  for (let i = 0; i < epochs; i++) {
    const progress = i / epochs;
    const stage = stageAtProgress(progress);
    const baseRate = stage === 0 ? 16 : stage === 1 ? 15 : stage === 2 ? 12 : 9;
    const rate = clamp(baseRate + rand(-1.5, 1.5), 5, 22);
    const depth = clamp(
      (stage === 0 ? 0.6 : stage === 1 ? 0.5 : stage === 2 ? 0.55 : 0.7) + rand(-0.05, 0.05),
      0.1,
      1
    );
    const brv = clamp((stage === 3 ? 45 : stage === 0 ? 75 : 60) + rand(-8, 8), 0, 100);

    // 模拟异常事件
    const apnea = i >= 315 && i <= 327; // ~6 min apnea cluster
    const cough = i === 170 || i === 580;
    const arousal = i === 480 || i === 745;

    let ahi = 0;
    if (i >= 315) {
      const elapsedHours = Math.max((i * 30) / 3600, 0.01);
      ahi = clamp((2 + (i - 315) * 0.05) / elapsedHours, 0, 35);
    }

    points.push({
      ts: baseTs + i * 30 * 1000,
      stage,
      rate: apnea ? 0 : rate,
      depth: apnea ? 0 : depth,
      ahi: Number(ahi.toFixed(2)),
      brv: Number(brv.toFixed(1)),
      apnea,
      cough,
      arousal,
    });
  }

  return points;
}

export function generateEvents(timeline: TimelinePoint[]): SleepEvent[] {
  const events: SleepEvent[] = [];
  timeline.forEach((p, idx) => {
    if (p.apnea && !timeline[idx - 1]?.apnea) {
      events.push({
        id: `apnea-${p.ts}`,
        ts: p.ts,
        type: "apnea",
        label: "呼吸暂停",
        severity: "high",
        detail: `持续约 ${((327 - 315) * 30) / 60} 分钟，AHI 升至 ${p.ahi.toFixed(1)}`,
      });
    }
    if (p.cough) {
      events.push({
        id: `cough-${p.ts}`,
        ts: p.ts,
        type: "cough",
        label: "咳嗽",
        severity: "low",
        detail: "检测到咳嗽事件",
      });
    }
    if (p.arousal) {
      events.push({
        id: `arousal-${p.ts}`,
        ts: p.ts,
        type: "arousal",
        label: "微觉醒",
        severity: "medium",
        detail: "体动或呼吸变异触发",
      });
    }
  });
  return events;
}

export function computeSessionFromTimeline(
  timeline: TimelinePoint[],
  startedAt: number
): DeviceSession {
  const stageMinutes: Record<SleepStageKey, number> = {
    wake: 0,
    rem: 0,
    light: 0,
    deep: 0,
  };

  timeline.forEach((p) => {
    const key = STAGE_INFO[p.stage].key;
    stageMinutes[key] += 0.5; // 30s = 0.5 min
  });

  const totalApnea = timeline.filter((p) => p.apnea).length;
  const totalCough = timeline.filter((p) => p.cough).length;
  const totalArousal = timeline.filter((p) => p.arousal).length;
  const ahi = timeline[timeline.length - 1]?.ahi ?? 0;

  return {
    id: Math.floor(startedAt / 1000),
    deviceId: "t5ai-sleep-box-001",
    startedAt: new Date(startedAt).toISOString(),
    endedAt: new Date(startedAt + timeline.length * 30 * 1000).toISOString(),
    ahiIndex: Number(ahi.toFixed(2)),
    totalApneaEvents: totalApnea,
    totalArousals: totalArousal,
    totalCoughs: totalCough,
    stageMinutes,
  };
}

export function generateHistorySessions(days = 7): DeviceSession[] {
  const sessions: DeviceSession[] = [];
  const now = Date.now();

  for (let d = 0; d < days; d++) {
    const baseTs = now - (d + 1) * 24 * 60 * 60 * 1000 + 22 * 60 * 60 * 1000;
    const timeline = generateTimeline(baseTs);
    // 随机化历史数据，避免每天完全相同
    timeline.forEach((p) => {
      if (Math.random() < 0.05) p.stage = Math.random() < 0.5 ? 2 : 1;
    });
    sessions.push(computeSessionFromTimeline(timeline, baseTs));
  }

  return sessions;
}

export function getCurrentTelemetry(): LatestTelemetry {
  const timeline = generateTimeline();
  const last = timeline[timeline.length - 1];
  return {
    id: 1,
    deviceId: "t5ai-sleep-box-001",
    sessionId: 1,
    ts: last.ts,
    respirationRate: last.rate,
    tidalDepth: last.depth,
    ieRatio: Number((1.3 + rand(-0.1, 0.1)).toFixed(2)),
    brvScore: last.brv,
    sleepStage: last.stage,
    apneaEvent: last.apnea ? 1 : 0,
    coughCount: last.cough ? 1 : 0,
    arousalCount: last.arousal ? 1 : 0,
    ahiIndex: last.ahi,
    csPattern: 0,
    createdAt: new Date(last.ts).toISOString(),
  };
}

export function getLatestSession(): DeviceSession {
  const baseTs = Date.now() - 8 * 60 * 60 * 1000;
  const timeline = generateTimeline(baseTs);
  return computeSessionFromTimeline(timeline, baseTs);
}

export function getSleepScore(session: DeviceSession): number {
  // 基于深睡比例和 AHI 的简单评分
  const total = Object.values(session.stageMinutes).reduce((a, b) => a + b, 0) || 1;
  const deepRatio = session.stageMinutes.deep / total;
  const ahiPenalty = Math.min(session.ahiIndex * 3, 40);
  const score = clamp(Math.round(deepRatio * 180 + 60 - ahiPenalty), 40, 98);
  return score;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(ts: number | string): string {
  return new Date(ts).toLocaleDateString("zh-CN", {
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(ts: number | string): string {
  return new Date(ts).toLocaleString("zh-CN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getStageDistribution(minutes: Record<SleepStageKey, number>) {
  const total = Object.values(minutes).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(minutes).map(([stage, min]) => ({
    stage: stage as SleepStageKey,
    minutes: min,
    percentage: Math.round((min / total) * 100),
    label:
      stage === "wake" ? "清醒" : stage === "rem" ? "REM" : stage === "light" ? "浅睡" : "深睡",
    color:
      stage === "wake"
        ? "#e11d48"
        : stage === "rem"
        ? "#8b5cf6"
        : stage === "light"
        ? "#0ea5e9"
        : "#4338ca",
  }));
}

export function getAhiSeverity(ahi: number): { label: string; color: string } {
  if (ahi < 5) return { label: "正常", color: "text-emerald-600" };
  if (ahi < 15) return { label: "轻度", color: "text-amber-600" };
  if (ahi < 30) return { label: "中度", color: "text-orange-600" };
  return { label: "重度", color: "text-rose-600" };
}

export function getSleepQualityLabel(score: number): string {
  if (score >= 90) return "极佳";
  if (score >= 80) return "良好";
  if (score >= 70) return "一般";
  if (score >= 60) return "较差";
  return "需关注";
}
