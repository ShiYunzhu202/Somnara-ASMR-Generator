import { Router } from "express";
import { db } from "../db.js";
import type { SoundAsset } from "../types.js";

const router = Router();

const VALID_CATEGORIES = ["nature", "noise", "machine", "object", "body"];

router.get("/", (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : null;

  if (category && category !== "all" && !VALID_CATEGORIES.includes(category)) {
    res.status(400).json({ success: false, error: "无效的分类参数" });
    return;
  }

  let query = "SELECT * FROM sounds";
  const params: string[] = [];

  if (category && category !== "all") {
    query += " WHERE category = ?";
    params.push(category);
  }

  query += " ORDER BY category, name";

  try {
    const rows = db.prepare(query).all(...params) as SoundAsset[];

    const assets = rows.map((row) => ({
      ...row,
      tags: JSON.parse(row.tags),
      recommendedStates: JSON.parse(row.recommendedStates),
      attributionRequired: Boolean(row.attributionRequired),
    }));

    res.json({ success: true, data: { assets } });
  } catch (err) {
    console.error("Failed to fetch sounds:", err);
    res.status(500).json({ success: false, error: "获取声音素材失败" });
  }
});

router.get("/categories", (_req, res) => {
  try {
    const rows = db
      .prepare("SELECT category, COUNT(*) as count FROM sounds GROUP BY category ORDER BY category")
      .all() as Array<{ category: string; count: number }>;

    res.json({ success: true, data: { categories: rows } });
  } catch (err) {
    console.error("Failed to fetch categories:", err);
    res.status(500).json({ success: false, error: "获取分类统计失败" });
  }
});

router.get("/:id", (req, res) => {
  const { id } = req.params;
  if (!id || id.length > 128 || /[^a-z0-9-]/i.test(id)) {
    res.status(400).json({ success: false, error: "无效的声音 ID" });
    return;
  }

  try {
    const row = db.prepare("SELECT * FROM sounds WHERE id = ?").get(id) as SoundAsset | undefined;

    if (!row) {
      res.status(404).json({ success: false, error: "Sound not found" });
      return;
    }

    const asset = {
      ...row,
      tags: JSON.parse(row.tags),
      recommendedStates: JSON.parse(row.recommendedStates),
      attributionRequired: Boolean(row.attributionRequired),
    };

    res.json({ success: true, data: asset });
  } catch (err) {
    console.error(`Failed to fetch sound ${id}:`, err);
    res.status(500).json({ success: false, error: "获取声音素材失败" });
  }
});

export default router;
