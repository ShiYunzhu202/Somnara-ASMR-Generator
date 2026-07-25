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
const isProduction =
  process.env.NODE_ENV === "production" || process.argv.includes("--production");

app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "256kb" }));

app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
  const start = Date.now();
  const timestamp = new Date().toISOString();
  res.on("finish", () => {
    console.log(
      `[${timestamp}] ${req.method} ${req.path} ${res.statusCode} ${Date.now() - start}ms`
    );
  });
  next();
});

app.use("/api/sounds", soundsRouter);
app.use("/api/subscribe", subscribeRouter);
app.use("/api/device", deviceRouter);

app.get("/api/health", (_req, res) => {
  const soundCount = (
    db.prepare("SELECT COUNT(*) AS count FROM sounds").get() as { count: number }
  ).count;
  res.json({
    success: true,
    data: {
      status: "ok",
      mode: isProduction ? "production" : "development",
      sounds: soundCount,
    },
  });
});

app.use("/api", (_req: express.Request, res: express.Response) => {
  res.status(404).json({ success: false, error: "API route not found" });
});

if (isProduction) {
  const distPath = path.join(__dirname, "..", "dist");
  app.use(express.static(distPath));
  app.use((_req: express.Request, res: express.Response) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error("Express error:", err);
    const message =
      !isProduction && err instanceof Error ? err.message : "服务器内部错误";
    res.status(500).json({ success: false, error: message });
  }
);

const soundCount = (
  db.prepare("SELECT COUNT(*) AS count FROM sounds").get() as { count: number }
).count;
if (soundCount === 0) {
  console.log("Database is empty; loading bundled sound metadata...");
  seedDatabase();
}

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Somnara server running at http://localhost:${PORT} (${isProduction ? "production" : "development"})`
  );
});

server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Close the existing process or change PORT in .env.`);
  } else {
    console.error("Server failed to start:", error);
  }
  process.exit(1);
});

function shutdown(signal: string): void {
  console.log(`\nReceived ${signal}; shutting down...`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
});
