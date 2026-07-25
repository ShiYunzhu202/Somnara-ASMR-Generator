import "dotenv/config";
import { DatabaseSync } from "node:sqlite";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configuredPath = process.env.DATABASE_PATH?.trim();
export const databasePath = configuredPath
  ? path.resolve(process.cwd(), configuredPath)
  : path.join(__dirname, "..", "data", "somnara.db");

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const sqlite = new DatabaseSync(databasePath);

// Configure SQLite for durability, referential integrity, and lock handling.
sqlite.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
`);

type TransactionFunction<Args extends unknown[], Result> = (...args: Args) => Result;

/**
 * Small compatibility wrapper around Node.js' built-in SQLite module.
 * It keeps the existing route code simple while avoiding native npm builds
 * on Windows (and therefore avoids node-gyp / Visual Studio requirements).
 */
export const db = {
  prepare(sql: string) {
    return sqlite.prepare(sql);
  },

  exec(sql: string): void {
    sqlite.exec(sql);
  },

  close(): void {
    sqlite.close();
  },

  transaction<Args extends unknown[], Result>(
    fn: TransactionFunction<Args, Result>
  ): TransactionFunction<Args, Result> {
    return (...args: Args): Result => {
      sqlite.exec("BEGIN IMMEDIATE");
      try {
        const result = fn(...args);
        sqlite.exec("COMMIT");
        return result;
      } catch (error) {
        try {
          sqlite.exec("ROLLBACK");
        } catch {
          // Preserve the original application error if rollback also fails.
        }
        throw error;
      }
    };
  },
};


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
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_sounds_category ON sounds(category);

    CREATE TABLE IF NOT EXISTS subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_subscribers_email ON subscribers(email);

    CREATE TABLE IF NOT EXISTS devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceId TEXT NOT NULL UNIQUE,
      model TEXT NOT NULL DEFAULT '',
      version TEXT NOT NULL DEFAULT '',
      lastSeenAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_devices_deviceId ON devices(deviceId);

    CREATE TABLE IF NOT EXISTS sleep_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceId TEXT NOT NULL,
      startedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      endedAt TEXT,
      ahiIndex REAL NOT NULL DEFAULT 0,
      totalApneaEvents INTEGER NOT NULL DEFAULT 0,
      totalArousals INTEGER NOT NULL DEFAULT 0,
      totalCoughs INTEGER NOT NULL DEFAULT 0,
      wakeMinutes REAL NOT NULL DEFAULT 0,
      remMinutes REAL NOT NULL DEFAULT 0,
      lightMinutes REAL NOT NULL DEFAULT 0,
      deepMinutes REAL NOT NULL DEFAULT 0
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
      sleepStage INTEGER NOT NULL CHECK(sleepStage BETWEEN 0 AND 3),
      apneaEvent INTEGER NOT NULL,
      coughCount INTEGER NOT NULL,
      arousalCount INTEGER NOT NULL,
      ahiIndex REAL NOT NULL,
      csPattern INTEGER NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(sessionId) REFERENCES sleep_sessions(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_telemetry_deviceId_ts ON sleep_telemetry(deviceId, ts);
    CREATE INDEX IF NOT EXISTS idx_telemetry_sessionId ON sleep_telemetry(sessionId);

    CREATE TABLE IF NOT EXISTS sleep_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      deviceId TEXT NOT NULL,
      sessionId INTEGER,
      type TEXT NOT NULL,
      detail TEXT NOT NULL,
      ts INTEGER NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(sessionId) REFERENCES sleep_sessions(id) ON DELETE SET NULL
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
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_commands_deviceId ON device_commands(deviceId);
  `);
}

initSchema();
