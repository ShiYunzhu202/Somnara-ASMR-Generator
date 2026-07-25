import { Router } from "express";
import { db } from "../db.js";
import type {
  ApiResponse,
  DeviceCommand,
  DeviceRegistration,
  DeviceRow,
  DeviceSession,
  SleepEventPayload,
  SleepStage,
  SleepTelemetryPayload,
} from "../types.js";

const router = Router();
const SESSION_IDLE_MS = 2 * 60 * 60 * 1000;
const DEVICE_ID_PATTERN = /^[a-zA-Z0-9._:-]{1,128}$/;
const STAGE_NAMES: SleepStage[] = ["wake", "rem", "light", "deep"];
const LED_SCENES = new Set(["off", "breathe", "sunrise", "dusk", "deep", "alert"]);
const AUDIO_SCENES = new Set(["none", "sleep", "birds", "alarm", "pink"]);

function nowIso(): string {
  return new Date().toISOString();
}

function isValidDeviceId(value: unknown): value is string {
  return typeof value === "string" && DEVICE_ID_PATTERN.test(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function touchDevice(deviceId: string): void {
  db.prepare(
    `INSERT INTO devices (deviceId, lastSeenAt)
     VALUES (?, ?)
     ON CONFLICT(deviceId) DO UPDATE SET lastSeenAt=excluded.lastSeenAt`
  ).run(deviceId, nowIso());
}

function getOrCreateSession(deviceId: string): number {
  const openSession = db
    .prepare(
      `SELECT s.id, s.startedAt, MAX(t.createdAt) AS lastTelemetryAt
       FROM sleep_sessions s
       LEFT JOIN sleep_telemetry t ON t.sessionId = s.id
       WHERE s.deviceId = ? AND s.endedAt IS NULL
       GROUP BY s.id
       ORDER BY s.startedAt DESC
       LIMIT 1`
    )
    .get(deviceId) as
    | { id: number; startedAt: string; lastTelemetryAt: string | null }
    | undefined;

  if (openSession) {
    const lastActivity = Date.parse(openSession.lastTelemetryAt ?? openSession.startedAt);
    if (Number.isFinite(lastActivity) && Date.now() - lastActivity <= SESSION_IDLE_MS) {
      return openSession.id;
    }

    db.prepare("UPDATE sleep_sessions SET endedAt = ? WHERE id = ?")
      .run(openSession.lastTelemetryAt ?? nowIso(), openSession.id);
  }

  const result = db
    .prepare("INSERT INTO sleep_sessions (deviceId, startedAt) VALUES (?, ?)")
    .run(deviceId, nowIso());
  return Number(result.lastInsertRowid);
}

function validateTelemetry(value: unknown): value is SleepTelemetryPayload {
  if (!value || typeof value !== "object") return false;
  const t = value as Partial<SleepTelemetryPayload>;
  return (
    isValidDeviceId(t.deviceId) &&
    isFiniteNumber(t.ts) &&
    isFiniteNumber(t.respirationRate) &&
    t.respirationRate >= 0 &&
    isFiniteNumber(t.tidalDepth) &&
    t.tidalDepth >= 0 &&
    isFiniteNumber(t.ieRatio) &&
    t.ieRatio >= 0 &&
    isFiniteNumber(t.brvScore) &&
    t.brvScore >= 0 &&
    t.brvScore <= 100 &&
    isNonNegativeInteger(t.sleepStage) &&
    t.sleepStage <= 3 &&
    isNonNegativeInteger(t.apneaEvent) &&
    isNonNegativeInteger(t.coughCount) &&
    isNonNegativeInteger(t.arousalCount) &&
    isFiniteNumber(t.ahiIndex) &&
    t.ahiIndex >= 0 &&
    isNonNegativeInteger(t.csPattern)
  );
}

router.post("/register", (req, res) => {
  const body = req.body as DeviceRegistration;
  if (!isValidDeviceId(body?.deviceId)) {
    return res.status(400).json({ success: false, error: "invalid deviceId" });
  }

  const model = typeof body.model === "string" ? body.model.slice(0, 128) : "";
  const version = typeof body.version === "string" ? body.version.slice(0, 64) : "";

  db.prepare(
    `INSERT INTO devices (deviceId, model, version, lastSeenAt)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(deviceId) DO UPDATE SET
       model=excluded.model,
       version=excluded.version,
       lastSeenAt=excluded.lastSeenAt`
  ).run(body.deviceId, model, version, nowIso());

  const response: ApiResponse<DeviceRow> = {
    success: true,
    data: db.prepare("SELECT * FROM devices WHERE deviceId = ?").get(body.deviceId) as DeviceRow,
  };
  res.status(201).json(response);
});

router.post("/telemetry", (req, res) => {
  if (!validateTelemetry(req.body)) {
    return res.status(400).json({ success: false, error: "invalid telemetry payload" });
  }

  const t = req.body;
  const saveTelemetry = db.transaction(() => {
    touchDevice(t.deviceId);
    const sessionId = getOrCreateSession(t.deviceId);
    const previous = db
      .prepare(
        `SELECT ts FROM sleep_telemetry
         WHERE sessionId = ?
         ORDER BY id DESC LIMIT 1`
      )
      .get(sessionId) as { ts: number } | undefined;

    const elapsedMinutes = previous && t.ts > previous.ts
      ? Math.min((t.ts - previous.ts) / 60_000, 5)
      : 0;

    db.prepare(
      `INSERT INTO sleep_telemetry
        (deviceId, sessionId, ts, respirationRate, tidalDepth, ieRatio, brvScore,
         sleepStage, apneaEvent, coughCount, arousalCount, ahiIndex, csPattern)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      t.deviceId,
      sessionId,
      Math.trunc(t.ts),
      t.respirationRate,
      t.tidalDepth,
      t.ieRatio,
      t.brvScore,
      t.sleepStage,
      t.apneaEvent,
      t.coughCount,
      t.arousalCount,
      t.ahiIndex,
      t.csPattern
    );

    const stageCol = `${STAGE_NAMES[t.sleepStage]}Minutes`;
    db.prepare(
      `UPDATE sleep_sessions SET
         ahiIndex = MAX(ahiIndex, ?),
         totalApneaEvents = totalApneaEvents + ?,
         totalArousals = totalArousals + ?,
         totalCoughs = totalCoughs + ?,
         ${stageCol} = ${stageCol} + ?
       WHERE id = ?`
    ).run(
      t.ahiIndex,
      t.apneaEvent,
      t.arousalCount,
      t.coughCount,
      elapsedMinutes,
      sessionId
    );

    return sessionId;
  });

  const sessionId = saveTelemetry();
  res.status(201).json({ success: true, data: { sessionId } });
});

router.post("/event", (req, res) => {
  const event = req.body as SleepEventPayload;
  if (
    !isValidDeviceId(event?.deviceId) ||
    typeof event.type !== "string" ||
    event.type.length === 0 ||
    event.type.length > 64 ||
    !isFiniteNumber(event.ts)
  ) {
    return res.status(400).json({ success: false, error: "invalid event payload" });
  }

  touchDevice(event.deviceId);
  const sessionId = getOrCreateSession(event.deviceId);
  db.prepare(
    `INSERT INTO sleep_events (deviceId, sessionId, type, detail, ts)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    event.deviceId,
    sessionId,
    event.type,
    JSON.stringify(event.detail ?? {}),
    Math.trunc(event.ts)
  );

  res.status(201).json({ success: true, data: { sessionId } });
});

router.get("/command", (req, res) => {
  const deviceId = req.query.deviceId;
  if (!isValidDeviceId(deviceId)) {
    return res.status(400).json({ success: false, error: "invalid deviceId" });
  }

  touchDevice(deviceId);
  const cmd = db
    .prepare(
      `SELECT * FROM device_commands
       WHERE deviceId = ? AND fetchedAt IS NULL
       ORDER BY id ASC LIMIT 1`
    )
    .get(deviceId) as
    | {
        id: number;
        ledScene: string | null;
        audioScene: string | null;
        volume: number | null;
        breathTarget: number | null;
        alarmEnabled: number | null;
      }
    | undefined;

  if (cmd) {
    db.prepare("UPDATE device_commands SET fetchedAt = ? WHERE id = ?").run(nowIso(), cmd.id);
  }

  const command: DeviceCommand | null = cmd
    ? {
        ledScene: (cmd.ledScene as DeviceCommand["ledScene"]) ?? "off",
        audioScene: (cmd.audioScene as DeviceCommand["audioScene"]) ?? "none",
        volume: cmd.volume ?? 0.3,
        breathTarget: cmd.breathTarget ?? 6,
        alarmEnabled: Boolean(cmd.alarmEnabled ?? 0),
      }
    : null;

  res.json({
    success: true,
    data: {
      pending: command !== null,
      command,
    },
  });
});

router.post("/command", (req, res) => {
  const body = req.body as { deviceId?: unknown } & DeviceCommand;
  if (!isValidDeviceId(body.deviceId)) {
    return res.status(400).json({ success: false, error: "invalid deviceId" });
  }

  const hasCommand = [
    body.ledScene,
    body.audioScene,
    body.volume,
    body.breathTarget,
    body.alarmEnabled,
  ].some((value) => value !== undefined);

  if (!hasCommand) {
    return res.status(400).json({ success: false, error: "empty command" });
  }
  if (body.ledScene !== undefined && !LED_SCENES.has(body.ledScene)) {
    return res.status(400).json({ success: false, error: "invalid ledScene" });
  }
  if (body.audioScene !== undefined && !AUDIO_SCENES.has(body.audioScene)) {
    return res.status(400).json({ success: false, error: "invalid audioScene" });
  }
  if (body.volume !== undefined && (!isFiniteNumber(body.volume) || body.volume < 0 || body.volume > 1)) {
    return res.status(400).json({ success: false, error: "volume must be between 0 and 1" });
  }
  if (
    body.breathTarget !== undefined &&
    (!isFiniteNumber(body.breathTarget) || body.breathTarget < 3 || body.breathTarget > 20)
  ) {
    return res.status(400).json({ success: false, error: "invalid breathTarget" });
  }
  if (body.alarmEnabled !== undefined && typeof body.alarmEnabled !== "boolean") {
    return res.status(400).json({ success: false, error: "invalid alarmEnabled" });
  }

  touchDevice(body.deviceId);
  const result = db.prepare(
    `INSERT INTO device_commands
      (deviceId, ledScene, audioScene, volume, breathTarget, alarmEnabled)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    body.deviceId,
    body.ledScene ?? null,
    body.audioScene ?? null,
    body.volume ?? null,
    body.breathTarget ?? null,
    body.alarmEnabled === undefined ? null : body.alarmEnabled ? 1 : 0
  );

  res.status(201).json({ success: true, data: { id: Number(result.lastInsertRowid) } });
});

router.get("/sessions", (req, res) => {
  const deviceId = req.query.deviceId;
  if (!isValidDeviceId(deviceId)) {
    return res.status(400).json({ success: false, error: "invalid deviceId" });
  }

  const rows = db
    .prepare(
      `SELECT * FROM sleep_sessions
       WHERE deviceId = ?
       ORDER BY startedAt DESC LIMIT 30`
    )
    .all(deviceId) as Array<{
      id: number;
      deviceId: string;
      startedAt: string;
      endedAt: string | null;
      ahiIndex: number;
      totalApneaEvents: number;
      totalArousals: number;
      totalCoughs: number;
      wakeMinutes: number;
      remMinutes: number;
      lightMinutes: number;
      deepMinutes: number;
    }>;

  const sessions: DeviceSession[] = rows.map((row) => ({
    id: row.id,
    deviceId: row.deviceId,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    ahiIndex: row.ahiIndex,
    totalApneaEvents: row.totalApneaEvents,
    totalArousals: row.totalArousals,
    totalCoughs: row.totalCoughs,
    stageMinutes: {
      wake: row.wakeMinutes,
      rem: row.remMinutes,
      light: row.lightMinutes,
      deep: row.deepMinutes,
    },
  }));

  res.json({ success: true, data: sessions });
});

router.get("/telemetry/latest", (req, res) => {
  const deviceId = req.query.deviceId;
  if (!isValidDeviceId(deviceId)) {
    return res.status(400).json({ success: false, error: "invalid deviceId" });
  }

  const row = db
    .prepare(
      `SELECT * FROM sleep_telemetry
       WHERE deviceId = ?
       ORDER BY ts DESC, id DESC LIMIT 1`
    )
    .get(deviceId) ?? null;

  res.json({ success: true, data: row });
});

export default router;
