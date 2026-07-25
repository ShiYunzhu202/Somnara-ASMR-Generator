import { apiFetch } from "./client.js";

export interface SoundAsset {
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
}

export interface SoundsResponse {
  assets: SoundAsset[];
}

export interface CategoryCount {
  category: string;
  count: number;
}

export interface CategoriesResponse {
  categories: CategoryCount[];
}

export async function fetchSounds(category?: string): Promise<SoundsResponse> {
  const query = category && category !== "all" ? `?category=${encodeURIComponent(category)}` : "";
  return apiFetch<SoundsResponse>(`/api/sounds${query}`);
}

export async function fetchCategories(): Promise<CategoriesResponse> {
  return apiFetch<CategoriesResponse>("/api/sounds/categories");
}

export async function fetchSoundById(id: string): Promise<SoundAsset> {
  return apiFetch<SoundAsset>(`/api/sounds/${encodeURIComponent(id)}`);
}
