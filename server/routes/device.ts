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

const STAGE_NAMES: SleepStage[] = ["wake", "rem", "light", "deep"];

function nowIso(): string {
  return new Date().toISOString();
}

function validateTelemetry(t: Partial<SleepTelemetryPayload>): string | null {
  if (!t.deviceId) return "deviceId required";
  if (typeof t.ts !== "number") return "ts (number) required";
  if (typeof t.respirationRate !== "number") return "respirationRate required";
  if (typeof t.tidalDepth !== "number") return "tidalDepth required";
  if (typeof t.ieRatio !== "number") return "ieRatio required";
  if (typeof t.brvScore !== "number") return "brvScore required";
  if (typeof t.sleepStage !== "number" || t.sleepStage < 0 || t.sleepStage > 3) {
    return "sleepStage must be 0-3";
  }
  if (typeof t.apneaEvent !== "number") return "apneaEvent required";
  if (typeof t.coughCount !== "number") return "coughCount required";
  if (typeof t.arousalCount !== "number") return "arousalCount required";
  if (typeof t.ahiIndex !== "number") return "ahiIndex required";
  if (typeof t.csPattern !== "number") return "csPattern required";
  return null;
}

function getOrCreateSession(deviceId: string): number {
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const row = db
    .prepare(
      `SELECT id FROM sleep_sessions
       WHERE deviceId = ? AND (endedAt IS NULL OR endedAt > ?)
       ORDER BY startedAt DESC LIMIT 1`
    )
    .get(deviceId, twoHoursAgo) as { id: number } | undefined;

  if (row) return row.id;

  const result = db
    .prepare(`INSERT INTO sleep_sessions (deviceId, startedAt) VALUES (?, ?)`)
    .run(deviceId, nowIso());
  return Number(result.lastInsertRowid);
}

// ------------------------------------------------------------------
// POST /api/device/register
// ------------------------------------------------------------------
router.post("/register", (req, res) => {
  const body = req.body as DeviceRegistration;
  if (!body?.deviceId) {
    return res.status(400).json({ success: false, error: "deviceId required" });
  }

  db.prepare(
    `INSERT INTO devices (deviceId, model, version, lastSeenAt)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(deviceId) DO UPDATE SET
       model=excluded.model,
       version=excluded.version,
       lastSeenAt=excluded.lastSeenAt`
  ).run(body.deviceId, body.model ?? "", body.version ?? "", nowIso());

  const response: ApiResponse<DeviceRow> = {
    success: true,
    data: db.prepare("SELECT * FROM devices WHERE deviceId = ?").get(body.deviceId) as DeviceRow,
  };
  res.json(response);
});

// ------------------------------------------------------------------
// POST /api/device/telemetry
// ------------------------------------------------------------------
router.post("/telemetry", (req, res) => {
  const t = req.body as SleepTelemetryPayload;
  const err = validateTelemetry(t);
  if (err) {
    return res.status(400).json({ success: false, error: err });
  }

  const sessionId = getOrCreateSession(t.deviceId);

  db.prepare(
    `INSERT INTO sleep_telemetry
      (deviceId, sessionId, ts, respirationRate, tidalDepth, ieRatio, brvScore,
       sleepStage, apneaEvent, coughCount, arousalCount, ahiIndex, csPattern)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    t.deviceId,
    sessionId,
    t.ts,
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

  const stageCol = `${STAGE_NAMES[t.sleepStage] ?? "wake"}Minutes`;
  db.prepare(
    `UPDATE sleep_sessions SET
       ahiIndex = MAX(ahiIndex, ?),
       totalApneaEvents = totalApneaEvents + ?,
       totalArousals = totalArousals + ?,
       totalCoughs = totalCoughs + ?,
       ${stageCol} = ${stageCol} + 1
     WHERE id = ?`
  ).run(t.ahiIndex, t.apneaEvent, t.arousalCount, t.coughCount, sessionId);

  db.prepare("UPDATE devices SET lastSeenAt = ? WHERE deviceId = ?").run(nowIso(), t.deviceId);

  res.json({ success: true, data: { sessionId } });
});

// ------------------------------------------------------------------
// POST /api/device/event
// ------------------------------------------------------------------
router.post("/event", (req, res) => {
  const e = req.body as SleepEventPayload;
  if (!e?.deviceId || !e.type) {
    return res.status(400).json({ success: false, error: "deviceId and type required" });
  }

  const sessionId = getOrCreateSession(e.deviceId);
  db.prepare(
    `INSERT INTO sleep_events (deviceId, sessionId, type, detail, ts)
     VALUES (?, ?, ?, ?, ?)`
  ).run(e.deviceId, sessionId, e.type, JSON.stringify(e.detail ?? {}), e.ts ?? Date.now());

  res.json({ success: true });
});

// ------------------------------------------------------------------
// POST /api/device/session/end
// ------------------------------------------------------------------
router.post("/session/end", (req, res) => {
  const { deviceId } = req.body as { deviceId?: string };
  if (!deviceId) {
    return res.status(400).json({ success: false, error: "deviceId required" });
  }

  db.prepare(
    `UPDATE sleep_sessions SET endedAt = ?
     WHERE deviceId = ? AND endedAt IS NULL`
  ).run(nowIso(), deviceId);

  res.json({ success: true });
});

// ------------------------------------------------------------------
// GET /api/device/command?deviceId=xxx
// ------------------------------------------------------------------
router.get("/command", (req, res) => {
  const deviceId = req.query.deviceId as string;
  if (!deviceId) {
    return res.status(400).json({ success: false, error: "deviceId required" });
  }

  const cmd = db
    .prepare(
      `SELECT * FROM device_commands
       WHERE deviceId = ? AND fetchedAt IS NULL
       ORDER BY createdAt ASC LIMIT 1`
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

  const response: ApiResponse<DeviceCommand> = {
    success: true,
    data: {
      ledScene: (cmd?.ledScene as DeviceCommand["ledScene"]) ?? "off",
      audioScene: (cmd?.audioScene as DeviceCommand["audioScene"]) ?? "none",
      volume: cmd?.volume ?? 0.3,
      breathTarget: cmd?.breathTarget ?? 6.0,
      alarmEnabled: Boolean(cmd?.alarmEnabled ?? 0),
    },
  };
  res.json(response);
});

// ------------------------------------------------------------------
// POST /api/device/command
// ------------------------------------------------------------------
router.post("/command", (req, res) => {
  const { deviceId, ...cmd } = req.body as { deviceId: string } & DeviceCommand;
  if (!deviceId) {
    return res.status(400).json({ success: false, error: "deviceId required" });
  }

  const validLedScenes: Array<DeviceCommand["ledScene"]> = [
    "off",
    "breathe",
    "sunrise",
    "dusk",
    "deep",
    "alert",
  ];
  const validAudioScenes: Array<DeviceCommand["audioScene"]> = [
    "none",
    "sleep",
    "birds",
    "alarm",
    "pink",
  ];

  if (cmd.ledScene && !validLedScenes.includes(cmd.ledScene)) {
    return res.status(400).json({ success: false, error: "invalid ledScene" });
  }
  if (cmd.audioScene && !validAudioScenes.includes(cmd.audioScene)) {
    return res.status(400).json({ success: false, error: "invalid audioScene" });
  }

  db.prepare(
    `INSERT INTO device_commands
      (deviceId, ledScene, audioScene, volume, breathTarget, alarmEnabled)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    deviceId,
    cmd.ledScene ?? null,
    cmd.audioScene ?? null,
    cmd.volume ?? null,
    cmd.breathTarget ?? null,
    cmd.alarmEnabled ? 1 : 0
  );

  res.json({ success: true });
});

// ------------------------------------------------------------------
// GET /api/device/sessions?deviceId=xxx
// ------------------------------------------------------------------
router.get("/sessions", (req, res) => {
  const deviceId = req.query.deviceId as string;
  if (!deviceId) {
    return res.status(400).json({ success: false, error: "deviceId required" });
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

  const sessions: DeviceSession[] = rows.map((r) => ({
    id: r.id,
    deviceId: r.deviceId,
    startedAt: r.startedAt,
    endedAt: r.endedAt,
    ahiIndex: r.ahiIndex,
    totalApneaEvents: r.totalApneaEvents,
    totalArousals: r.totalArousals,
    totalCoughs: r.totalCoughs,
    stageMinutes: {
      wake: r.wakeMinutes,
      rem: r.remMinutes,
      light: r.lightMinutes,
      deep: r.deepMinutes,
    },
  }));

  res.json({ success: true, data: sessions });
});

// ------------------------------------------------------------------
// GET /api/device/telemetry/latest?deviceId=xxx
// ------------------------------------------------------------------
router.get("/telemetry/latest", (req, res) => {
  const deviceId = req.query.deviceId as string;
  if (!deviceId) {
    return res.status(400).json({ success: false, error: "deviceId required" });
  }

  const row = db
    .prepare(
      `SELECT * FROM sleep_telemetry
       WHERE deviceId = ?
       ORDER BY ts DESC LIMIT 1`
    )
    .get(deviceId);

  res.json({ success: true, data: row });
});

// ------------------------------------------------------------------
// GET /api/device/telemetry?deviceId=xxx&start=ts&end=ts&limit=xxx
// ------------------------------------------------------------------
router.get("/telemetry", (req, res) => {
  const deviceId = req.query.deviceId as string;
  if (!deviceId) {
    return res.status(400).json({ success: false, error: "deviceId required" });
  }

  const start = Number(req.query.start) || 0;
  const end = Number(req.query.end) || Date.now();
  const limit = Math.min(Number(req.query.limit) || 1000, 5000);

  const rows = db
    .prepare(
      `SELECT * FROM sleep_telemetry
       WHERE deviceId = ? AND ts >= ? AND ts <= ?
       ORDER BY ts ASC LIMIT ?`
    )
    .all(deviceId, start, end, limit);

  res.json({ success: true, data: rows });
});

// ------------------------------------------------------------------
// GET /api/device/events?deviceId=xxx&limit=xxx
// ------------------------------------------------------------------
router.get("/events", (req, res) => {
  const deviceId = req.query.deviceId as string;
  if (!deviceId) {
    return res.status(400).json({ success: false, error: "deviceId required" });
  }

  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const rows = db
    .prepare(
      `SELECT * FROM sleep_events
       WHERE deviceId = ?
       ORDER BY ts DESC LIMIT ?`
    )
    .all(deviceId, limit);

  res.json({ success: true, data: rows });
});

export default router;
