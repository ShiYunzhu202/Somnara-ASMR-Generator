/**
 * Hardware simulator for Somna Loop T5AI Sleep Box.
 * Run with: npx tsx server/simulator.ts
 *
 * Simulates a sleep session by posting telemetry to the local backend every
 * 2 seconds. Use it to verify the dashboard/reports without real hardware.
 */

const API_BASE = process.env.API_BASE || "http://localhost:3001";
const DEVICE_ID = process.env.DEVICE_ID || "t5ai-sleep-box-001";
const INTERVAL_MS = Number(process.env.INTERVAL_MS) || 2000;

interface Telemetry {
  deviceId: string;
  ts: number;
  respirationRate: number;
  tidalDepth: number;
  ieRatio: number;
  brvScore: number;
  sleepStage: number;
  apneaEvent: number;
  coughCount: number;
  arousalCount: number;
  ahiIndex: number;
  csPattern: number;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function rand(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function stageAtProgress(p: number): number {
  if (p < 0.05) return 0;
  if (p < 0.15) return 2;
  if (p < 0.35) return 3;
  if (p < 0.45) return 2;
  if (p < 0.65) return 1;
  if (p < 0.78) return 3;
  if (p < 0.88) return 2;
  return 0;
}

async function post(path: string, body: unknown): Promise<void> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${path} ${res.status}: ${text}`);
  }
}

async function main(): Promise<void> {
  console.log(`Simulating device ${DEVICE_ID} -> ${API_BASE}`);

  await post("/api/device/register", {
    deviceId: DEVICE_ID,
    model: "T5AI-CORE",
    version: "1.0.0",
  });
  console.log("Device registered");

  const sessionStart = Date.now();
  const sessionDuration = 8 * 60 * 60 * 1000; // 8 hours compressed
  const stepMs = 30 * 1000; // each telemetry represents 30s
  let currentTs = sessionStart;
  let apneaCounter = 0;
  let coughCounter = 0;
  let arousalCounter = 0;

  while (currentTs < sessionStart + sessionDuration) {
    const progress = (currentTs - sessionStart) / sessionDuration;
    const stage = stageAtProgress(progress);

    const baseRate = stage === 0 ? 16 : stage === 1 ? 15 : stage === 2 ? 12 : 9;
    const rate = clamp(baseRate + rand(-1.5, 1.5), 5, 22);
    const depth = clamp(
      (stage === 0 ? 0.6 : stage === 1 ? 0.5 : stage === 2 ? 0.55 : 0.7) + rand(-0.05, 0.05),
      0.1,
      1
    );
    const brv = clamp((stage === 3 ? 45 : stage === 0 ? 75 : 60) + rand(-8, 8), 0, 100);

    const apnea = progress > 0.35 && progress < 0.38 ? 1 : 0;
    const cough = Math.random() < 0.005 ? 1 : 0;
    const arousal = Math.random() < 0.008 ? 1 : 0;

    apneaCounter += apnea;
    coughCounter += cough;
    arousalCounter += arousal;

    const elapsedHours = Math.max((currentTs - sessionStart) / 3600000, 0.01);
    const ahi = clamp(apneaCounter / elapsedHours, 0, 35);

    const telemetry: Telemetry = {
      deviceId: DEVICE_ID,
      ts: currentTs,
      respirationRate: apnea ? 0 : Number(rate.toFixed(2)),
      tidalDepth: apnea ? 0 : Number(depth.toFixed(3)),
      ieRatio: Number((1.3 + rand(-0.1, 0.1)).toFixed(2)),
      brvScore: Number(brv.toFixed(1)),
      sleepStage: stage,
      apneaEvent: apnea,
      coughCount: cough,
      arousalCount: arousal,
      ahiIndex: Number(ahi.toFixed(2)),
      csPattern: 0,
    };

    await post("/api/device/telemetry", telemetry);

    if (cough) {
      await post("/api/device/event", {
        deviceId: DEVICE_ID,
        type: "cough",
        detail: { detail: "检测到咳嗽事件" },
        ts: currentTs,
      });
    }
    if (apnea) {
      await post("/api/device/event", {
        deviceId: DEVICE_ID,
        type: "apnea",
        detail: { detail: "呼吸暂停事件" },
        ts: currentTs,
      });
    }
    if (arousal) {
      await post("/api/device/event", {
        deviceId: DEVICE_ID,
        type: "arousal",
        detail: { detail: "微觉醒事件" },
        ts: currentTs,
      });
    }

    process.stdout.write(
      `\rStage: ${stage} | Rate: ${telemetry.respirationRate.toFixed(1)} | AHI: ${telemetry.ahiIndex.toFixed(2)} | Time: ${new Date(
        currentTs
      ).toLocaleTimeString("zh-CN")}`
    );

    await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
    currentTs += stepMs;
  }

  await post("/api/device/session/end", { deviceId: DEVICE_ID });
  console.log("\nSession ended");
  process.exit(0);
}

main().catch((err) => {
  console.error("Simulator error:", err);
  process.exit(1);
});
