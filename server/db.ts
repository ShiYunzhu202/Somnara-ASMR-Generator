import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, "..", "data", "somna.db");

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sounds (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('loop', 'oneShot')),
      url TEXT NOT NULL,
      durationSec REAL NOT NULL,
      sampleRate INTEGER NOT NULL,
      channels INTEGER NOT NULL,
      frequencyProfile TEXT NOT NULL,
      tags TEXT NOT NULL,
      stimulation REAL NOT NULL,
      masking REAL NOT NULL,
      recommendedStates TEXT NOT NULL,
      license TEXT NOT NULL,
      source TEXT NOT NULL,
      sourceUrl TEXT,
      attributionRequired INTEGER NOT NULL DEFAULT 0,
      productionNote TEXT NOT NULL,
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_sounds_category ON sounds(category);

    CREATE TABLE IF NOT EXISTS subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers(email);

    CREATE TABLE IF NOT EXISTS devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceId TEXT NOT NULL UNIQUE,
      model TEXT NOT NULL DEFAULT '',
      version TEXT NOT NULL DEFAULT '',
      lastSeenAt TEXT DEFAULT CURRENT_TIMESTAMP,
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_devices_deviceId ON devices(deviceId);

    CREATE TABLE IF NOT EXISTS sleep_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceId TEXT NOT NULL,
      startedAt TEXT DEFAULT CURRENT_TIMESTAMP,
      endedAt TEXT,
      ahiIndex REAL DEFAULT 0,
      totalApneaEvents INTEGER DEFAULT 0,
      totalArousals INTEGER DEFAULT 0,
      totalCoughs INTEGER DEFAULT 0,
      wakeMinutes INTEGER DEFAULT 0,
      remMinutes INTEGER DEFAULT 0,
      lightMinutes INTEGER DEFAULT 0,
      deepMinutes INTEGER DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_sleep_sessions_deviceId ON sleep_sessions(deviceId);

    CREATE TABLE IF NOT EXISTS sleep_telemetry (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceId TEXT NOT NULL,
      sessionId INTEGER,
      ts INTEGER NOT NULL,
      respirationRate REAL NOT NULL,
      tidalDepth REAL NOT NULL,
      ieRatio REAL NOT NULL,
      brvScore REAL NOT NULL,
      sleepStage INTEGER NOT NULL,
      apneaEvent INTEGER NOT NULL,
      coughCount INTEGER NOT NULL,
      arousalCount INTEGER NOT NULL,
      ahiIndex REAL NOT NULL,
      csPattern INTEGER NOT NULL,
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_telemetry_deviceId_ts ON sleep_telemetry(deviceId, ts);

    CREATE TABLE IF NOT EXISTS sleep_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceId TEXT NOT NULL,
      sessionId INTEGER,
      type TEXT NOT NULL,
      detail TEXT NOT NULL,
      ts INTEGER NOT NULL,
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_events_deviceId_ts ON sleep_events(deviceId, ts);

    CREATE TABLE IF NOT EXISTS device_commands (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceId TEXT NOT NULL,
      ledScene TEXT,
      audioScene TEXT,
      volume REAL,
      breathTarget REAL,
      alarmEnabled INTEGER,
      fetchedAt TEXT,
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_commands_deviceId ON device_commands(deviceId);
  `);
}

initSchema();
