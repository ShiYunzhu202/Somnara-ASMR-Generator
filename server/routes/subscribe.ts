import { Router } from "express";
import { db } from "../db.js";

const router = Router();

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/", (req, res) => {
  const { email } = req.body;

  if (!email || typeof email !== "string") {
    res.status(400).json({ success: false, error: "请提供邮箱地址" });
    return;
  }

  const normalized = email.trim().toLowerCase();

  if (normalized.length > 254) {
    res.status(400).json({ success: false, error: "邮箱地址过长" });
    return;
  }

  if (!emailRegex.test(normalized)) {
    res.status(400).json({ success: false, error: "邮箱格式不正确" });
    return;
  }

  try {
    const result = db
      .prepare("INSERT INTO subscribers (email) VALUES (?)")
      .run(normalized);

    res.status(201).json({
      success: true,
      data: { id: result.lastInsertRowid, email: normalized },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("UNIQUE constraint failed")) {
      res.status(409).json({ success: false, error: "该邮箱已经预约过了" });
      return;
    }
    console.error("Failed to subscribe:", err);
    res.status(500).json({ success: false, error: "提交失败，请稍后重试" });
  }
});

export default router;
