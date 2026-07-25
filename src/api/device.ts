import { apiFetch } from "./client";
import type { DeviceCommand, DeviceSession } from "../../server/types";
export type { DeviceSession } from "../../server/types";

const DEVICE_ID = "t5ai-sleep-box-001";

export interface LatestTelemetry {
  id: number;
  deviceId: string;
  sessionId: number | null;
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
  createdAt: string;
}

export async function getLatestTelemetry(
  deviceId = DEVICE_ID
): Promise<LatestTelemetry | null> {
  return apiFetch<LatestTelemetry | null>(
    `/api/device/telemetry/latest?deviceId=${encodeURIComponent(deviceId)}`
  );
}

export async function getSessions(
  deviceId = DEVICE_ID
): Promise<DeviceSession[]> {
  return apiFetch<DeviceSession[]>(
    `/api/device/sessions?deviceId=${encodeURIComponent(deviceId)}`
  );
}

export async function sendCommand(
  command: DeviceCommand & { deviceId?: string }
): Promise<void> {
  await apiFetch<void>("/api/device/command", {
    method: "POST",
    body: JSON.stringify({
      deviceId: command.deviceId ?? DEVICE_ID,
      ...command,
    }),
  });
}

export const STAGE_LABELS: Record<number, string> = {
  0: "清醒",
  1: "REM",
  2: "浅睡",
  3: "深睡",
};
