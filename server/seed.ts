import fs from "fs";
import path from "path";
import { fileURLToPath, pathToFileURL } from "url";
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

function readLibrary(): SoundLibraryJson {
  const jsonPath = path.join(__dirname, "seed-data", "sound-library.json");
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`Sound seed file is missing: ${jsonPath}`);
  }

  const library = JSON.parse(fs.readFileSync(jsonPath, "utf-8")) as SoundLibraryJson;
  if (!Array.isArray(library.assets) || library.assets.length !== library.assetCount) {
    throw new Error("Sound seed file is invalid: assetCount does not match assets.length");
  }
  return library;
}

export function seedDatabase(): void {
  const library = readLibrary();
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

  const before = db.prepare("SELECT COUNT(*) as count FROM sounds").get() as { count: number };

  const insertMany = db.transaction((assets: SoundLibraryJson["assets"]) => {
    for (const asset of assets) {
      insert.run({
        ...asset,
        tags: JSON.stringify(asset.tags),
        recommendedStates: JSON.stringify(asset.recommendedStates),
        attributionRequired: asset.attributionRequired ? 1 : 0,
      });
    }
  });

  insertMany(library.assets);

  const after = db.prepare("SELECT COUNT(*) as count FROM sounds").get() as { count: number };
  console.log(`Seeded sounds: ${after.count} (was ${before.count})`);
}

const isMainModule = process.argv[1]
  ? import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
  : false;

if (isMainModule) {
  seedDatabase();
}
