export interface SoundAsset {
  id: string;
  name: string;
  category: string;
  type: "loop" | "oneShot";
  url: string;
  durationSec: number;
  sampleRate: number;
  channels: number;
  frequencyProfile: string;
  tags: string;
  stimulation: number;
  masking: number;
  recommendedStates: string;
  license: string;
  source: string;
  sourceUrl: string | null;
  attributionRequired: number;
  productionNote: string;
}

export interface Subscriber {
  id: number;
  email: string;
  createdAt: string;
}

export interface SubscribeRequest {
  email: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// ------------------------------------------------------------------
// Sleep box device types
// ------------------------------------------------------------------

export type SleepStage = "wake" | "rem" | "light" | "deep";

export interface DeviceRegistration {
  deviceId: string;
  model?: string;
  version?: string;
}

export interface SleepTelemetryPayload {
  deviceId: string;
  ts: number;
  respirationRate: number;
  tidalDepth: number;
  ieRatio: number;
  brvScore: number;
  sleepStage: number; // 0=wake, 1=rem, 2=light, 3=deep
  apneaEvent: number;
  coughCount: number;
  arousalCount: number;
  ahiIndex: number;
  csPattern: number;
}

export interface SleepEventPayload {
  deviceId: string;
  type: string;
  detail: Record<string, unknown>;
  ts: number;
}

export interface DeviceCommand {
  ledScene?: "off" | "breathe" | "sunrise" | "dusk" | "deep" | "alert";
  audioScene?: "none" | "sleep" | "birds" | "alarm" | "pink";
  volume?: number;
  breathTarget?: number;
  alarmEnabled?: boolean;
}

export interface DeviceSession {
  id: number;
  deviceId: string;
  startedAt: string;
  endedAt: string | null;
  ahiIndex: number;
  totalApneaEvents: number;
  totalArousals: number;
  totalCoughs: number;
  stageMinutes: Record<SleepStage, number>;
}

export interface DeviceRow {
  id: number;
  deviceId: string;
  model: string;
  version: string;
  lastSeenAt: string;
  createdAt: string;
}
