import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface SoundLibraryJson {
  version: number;
  generatedAt: string;
  assetCount: number;
  assets: Array<{
    id: string;
    name: string;
    category: string;
    type: "loop" | "oneShot";
    url: string;
    durationSec: number;
    sampleRate: number;
    channels: number;
    frequencyProfile: string;
    tags: string[];
    stimulation: number;
    masking: number;
    recommendedStates: string[];
    license: string;
    source: string;
    sourceUrl: string | null;
    attributionRequired: boolean;
    productionNote: string;
  }>;
}

export function seedDatabase(): void {
  const jsonPath = path.join(__dirname, "..", "src", "data", "sound-library.json");
  const raw = fs.readFileSync(jsonPath, "utf-8");
  const library: SoundLibraryJson = JSON.parse(raw);

  const insert = db.prepare(`
    INSERT OR REPLACE INTO sounds (
      id, name, category, type, url, durationSec, sampleRate, channels,
      frequencyProfile, tags, stimulation, masking, recommendedStates,
      license, source, sourceUrl, attributionRequired, productionNote
    ) VALUES (
      @id, @name, @category, @type, @url, @durationSec, @sampleRate, @channels,
      @frequencyProfile, @tags, @stimulation, @masking, @recommendedStates,
      @license, @source, @sourceUrl, @attributionRequired, @productionNote
    )
  `);

  const existing = db.prepare("SELECT COUNT(*) as count FROM sounds").get() as { count: number };

  const insertMany = db.transaction((assets: SoundLibraryJson["assets"]) => {
    for (const asset of assets) {
      insert.run({
        id: asset.id,
        name: asset.name,
        category: asset.category,
        type: asset.type,
        url: asset.url,
        durationSec: asset.durationSec,
        sampleRate: asset.sampleRate,
        channels: asset.channels,
        frequencyProfile: asset.frequencyProfile,
        tags: JSON.stringify(asset.tags),
        stimulation: asset.stimulation,
        masking: asset.masking,
        recommendedStates: JSON.stringify(asset.recommendedStates),
        license: asset.license,
        source: asset.source,
        sourceUrl: asset.sourceUrl,
        attributionRequired: asset.attributionRequired ? 1 : 0,
        productionNote: asset.productionNote,
      });
    }
  });

  insertMany(library.assets);

  const after = db.prepare("SELECT COUNT(*) as count FROM sounds").get() as { count: number };
  console.log(`Seeded sounds: ${after.count} (was ${existing.count})`);
}

const isMainModule = import.meta.url === `file://${process.argv[1]}`;
if (isMainModule) {
  seedDatabase();
}
