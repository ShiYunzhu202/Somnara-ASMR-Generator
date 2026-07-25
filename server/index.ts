import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "./db.js";
import { seedDatabase } from "./seed.js";
import soundsRouter from "./routes/sounds.js";
import subscribeRouter from "./routes/subscribe.js";
import deviceRouter from "./routes/device.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const NODE_ENV = process.env.NODE_ENV || "development";

app.use(cors());
app.use(express.json());

// Request logging
app.use((req, _res, next) => {
  const start = Date.now();
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path}`);
  _res.on("finish", () => {
    const duration = Date.now() - start;
    console.log(`[${timestamp}] ${req.method} ${req.path} ${_res.statusCode} ${duration}ms`);
  });
  next();
});

app.use("/api/sounds", soundsRouter);
app.use("/api/subscribe", subscribeRouter);
app.use("/api/device", deviceRouter);

app.get("/api/health", (_req, res) => {
  res.json({ success: true, data: { status: "ok", env: NODE_ENV } });
});

if (NODE_ENV === "production") {
  const distPath = path.join(__dirname, "..", "dist");
  app.use(express.static(distPath));

  app.use((_req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

// Global error handler
// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Express error:", err);
  const message = NODE_ENV === "production" ? "服务器内部错误" : err.message || "未知错误";
  res.status(err.status || 500).json({ success: false, error: message });
});

// Auto-seed if the sounds table is empty
const soundCount = (
  db.prepare("SELECT COUNT(*) as count FROM sounds").get() as { count: number }
).count;
if (soundCount === 0) {
  console.log("Database empty, seeding sounds...");
  seedDatabase();
}

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running at http://0.0.0.0:${PORT} in ${NODE_ENV} mode`);
});

// Graceful shutdown
function shutdown(signal: string): void {
  console.log(`\nReceived ${signal}, shutting down gracefully...`);
  server.close(() => {
    db.close();
    console.log("Server and database connection closed.");
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

// Global error handlers
process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err);
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Rejection:", reason);
});
