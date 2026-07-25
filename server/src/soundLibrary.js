import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const databasePath = path.resolve(__dirname, '../data/sound-library.json');
const database = JSON.parse(fs.readFileSync(databasePath, 'utf8'));
const byId = new Map(database.assets.map((asset) => [asset.id, asset]));

const STATE_PROFILES = {
  HIGH_AROUSAL: {
    loopCount: 3,
    triggerCount: 1,
    preferredTags: ['rain', 'masking', 'continuous', 'low', 'warm'],
    avoidTags: ['bright', 'high'],
    masterVolume: 0.31,
    lowPassHz: 5000,
    highPassHz: 35,
    transitionSec: 4,
    roomSize: 0.36,
    reverbMix: 0.12,
    baseDistance: 1.5,
    motionDepth: 0.28,
    motionSpeed: 0.075,
    triggerRange: [5.5, 9.5],
    effect: '先用连续、可预测的遮蔽声降低外界突发刺激，再用少量低刺激触发音帮助注意力稳定。'
  },
  RELAXING: {
    loopCount: 3,
    triggerCount: 2,
    preferredTags: ['organic', 'water', 'soft', 'warm', 'asmr', 'slow'],
    avoidTags: ['dramatic', 'dense'],
    masterVolume: 0.27,
    lowPassHz: 4300,
    highPassHz: 30,
    transitionSec: 5,
    roomSize: 0.56,
    reverbMix: 0.22,
    baseDistance: 2.1,
    motionDepth: 0.52,
    motionSpeed: 0.052,
    triggerRange: [7, 13],
    effect: '将自然声床与柔和物体触发音分层，逐步拉远声源并增加空间包裹感。'
  },
  SLEEP_ONSET: {
    loopCount: 3,
    triggerCount: 1,
    preferredTags: ['continuous', 'low', 'slow', 'soft', 'hum', 'water'],
    avoidTags: ['bright', 'high', 'dramatic'],
    masterVolume: 0.21,
    lowPassHz: 3100,
    highPassHz: 28,
    transitionSec: 7,
    roomSize: 0.70,
    reverbMix: 0.30,
    baseDistance: 3.2,
    motionDepth: 0.38,
    motionSpeed: 0.036,
    triggerRange: [12, 20],
    effect: '降低触发密度和高频，把主体声源向远处移动，仅保留连续、低变化的声音床。'
  },
  STABLE_SLEEP: {
    loopCount: 2,
    triggerCount: 0,
    preferredTags: ['continuous', 'steady', 'low', 'hum', 'noise'],
    avoidTags: ['bright', 'rhythmic', 'dramatic', 'birds'],
    masterVolume: 0.13,
    lowPassHz: 2100,
    highPassHz: 24,
    transitionSec: 9,
    roomSize: 0.82,
    reverbMix: 0.24,
    baseDistance: 5.0,
    motionDepth: 0.10,
    motionSpeed: 0.018,
    triggerRange: [20, 30],
    effect: '停止离散触发，将声源拉远并压缩高频，只保留低强度、低变化的连续背景。'
  },
  REM_LIKE: {
    loopCount: 2,
    triggerCount: 0,
    preferredTags: ['continuous', 'steady', 'low', 'hum', 'underwater'],
    avoidTags: ['bright', 'rhythmic', 'dramatic'],
    masterVolume: 0.11,
    lowPassHz: 2400,
    highPassHz: 24,
    transitionSec: 9,
    roomSize: 0.78,
    reverbMix: 0.22,
    baseDistance: 5.5,
    motionDepth: 0.08,
    motionSpeed: 0.014,
    triggerRange: [20, 30],
    effect: '避免新增复杂刺激，采用远距离、低动态的持续声床维持环境一致性。'
  },
  DISTURBED: {
    loopCount: 3,
    triggerCount: 0,
    preferredTags: ['masking', 'rain', 'dense', 'continuous', 'noise'],
    avoidTags: ['bright', 'birds', 'rhythmic'],
    masterVolume: 0.25,
    lowPassHz: 3700,
    highPassHz: 30,
    transitionSec: 2.8,
    roomSize: 0.46,
    reverbMix: 0.16,
    baseDistance: 2.0,
    motionDepth: 0.20,
    motionSpeed: 0.045,
    triggerRange: [12, 18],
    effect: '短时提高熟悉背景声的遮蔽能力，减少离散触发，待状态稳定后再缓慢淡出。'
  }
};

function hashString(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededUnit(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function tagScore(asset, profile) {
  const recommended = asset.recommendedStates.includes(profile.state) ? 5 : 0;
  const preferred = profile.preferredTags.reduce((sum, tag) => sum + (asset.tags.includes(tag) ? 1.25 : 0), 0);
  const avoided = profile.avoidTags.reduce((sum, tag) => sum + (asset.tags.includes(tag) ? 1.8 : 0), 0);
  const calmness = (1 - asset.stimulation) * 1.8;
  const masking = asset.masking * profile.maskingWeight;
  return recommended + preferred + calmness + masking - avoided;
}

function chooseAssets(candidates, count, profile, seedBase) {
  if (count <= 0) return [];
  const scored = candidates
    .map((asset) => ({
      asset,
      score: tagScore(asset, profile) + seededUnit(hashString(`${seedBase}:${asset.id}`)) * 2.4
    }))
    .sort((a, b) => b.score - a.score);

  const selected = [];
  const categoryCounts = new Map();
  for (const entry of scored) {
    const countForCategory = categoryCounts.get(entry.asset.category) || 0;
    if (countForCategory >= 2 && selected.length < count - 1) continue;
    selected.push(entry.asset);
    categoryCounts.set(entry.asset.category, countForCategory + 1);
    if (selected.length >= count) break;
  }
  return selected;
}

function movementFor(asset, index, state) {
  if (['STABLE_SLEEP', 'REM_LIKE'].includes(state)) return 'static';
  if (asset.tags.includes('water') || asset.tags.includes('wind')) return index % 2 ? 'orbit' : 'drift';
  if (asset.tags.includes('rain') || asset.tags.includes('noise')) return 'breathe';
  return index % 2 ? 'drift' : 'static';
}

function lowPassFor(asset, globalLowPass) {
  if (asset.frequencyProfile === 'high') return Math.min(globalLowPass, 3600);
  if (asset.frequencyProfile === 'mid-high') return Math.min(globalLowPass, 4300);
  return globalLowPass;
}

export function getSoundLibrary() {
  return database;
}

export function getSoundAsset(id) {
  return byId.get(id) || null;
}

export function selectSoundscape(state, now = Date.now()) {
  const base = STATE_PROFILES[state] || STATE_PROFILES.RELAXING;
  const profile = {
    ...base,
    state,
    maskingWeight: ['HIGH_AROUSAL', 'DISTURBED'].includes(state) ? 3.2 : 1.4
  };
  const epoch = Math.floor(now / 20000);
  const seedBase = `${state}:${epoch}`;
  const loops = chooseAssets(database.assets.filter((asset) => asset.type === 'loop'), profile.loopCount, profile, `${seedBase}:loops`);
  const triggers = chooseAssets(database.assets.filter((asset) => asset.type === 'oneShot'), profile.triggerCount, profile, `${seedBase}:triggers`);

  const loopGains = profile.loopCount === 2 ? [0.56, 0.36] : [0.48, 0.31, 0.20];
  const loopLayers = loops.map((asset, index) => {
    const side = index === 0 ? 0 : (index % 2 ? -1 : 1);
    const distance = Number((profile.baseDistance + index * 0.75).toFixed(1));
    return {
      id: asset.id,
      name: asset.name,
      url: asset.url,
      category: asset.category,
      type: asset.type,
      role: index === 0 ? '主声床' : '辅助声床',
      gain: loopGains[index] ?? 0.18,
      playbackRate: Number((0.985 + seededUnit(hashString(`${seedBase}:${asset.id}:rate`)) * 0.03).toFixed(3)),
      lowPassHz: lowPassFor(asset, profile.lowPassHz),
      highPassHz: profile.highPassHz,
      pan: Number((side * (0.24 + index * 0.15)).toFixed(2)),
      distance,
      movement: movementFor(asset, index, state),
      motionDepth: Number((profile.motionDepth * (1 - index * 0.14)).toFixed(2)),
      motionSpeed: Number((profile.motionSpeed * (1 + index * 0.18)).toFixed(3)),
      reverbMix: Number(Math.min(0.55, profile.reverbMix + index * 0.04).toFixed(2)),
      frequencyProfile: asset.frequencyProfile,
      tags: asset.tags.slice(0, 4),
      source: asset.source,
      license: asset.license
    };
  });

  const triggerLayers = triggers.map((asset, index) => {
    const unit = seededUnit(hashString(`${seedBase}:${asset.id}:density`));
    const every = profile.triggerRange[0] + unit * (profile.triggerRange[1] - profile.triggerRange[0]);
    return {
      id: asset.id,
      name: asset.name,
      url: asset.url,
      category: asset.category,
      type: asset.type,
      role: '离散触发',
      gain: Number((0.20 - index * 0.035).toFixed(2)),
      playbackRate: Number((0.96 + seededUnit(hashString(`${seedBase}:${asset.id}:pitch`)) * 0.08).toFixed(3)),
      lowPassHz: lowPassFor(asset, profile.lowPassHz),
      highPassHz: profile.highPassHz,
      pan: index % 2 ? 0.5 : -0.5,
      distance: Number((profile.baseDistance + 0.4 + index * 0.7).toFixed(1)),
      movement: 'random',
      motionDepth: Number((profile.motionDepth * 0.6).toFixed(2)),
      motionSpeed: Number((profile.motionSpeed * 0.75).toFixed(3)),
      reverbMix: Number(Math.min(0.6, profile.reverbMix + 0.12).toFixed(2)),
      triggerEverySec: Number(every.toFixed(1)),
      frequencyProfile: asset.frequencyProfile,
      tags: asset.tags.slice(0, 4),
      source: asset.source,
      license: asset.license
    };
  });

  return {
    sceneId: `${state}-${epoch}`,
    masterVolume: profile.masterVolume,
    transitionSec: profile.transitionSec,
    equalizer: {
      lowPassHz: profile.lowPassHz,
      highPassHz: profile.highPassHz,
      lowShelfDb: ['STABLE_SLEEP', 'REM_LIKE'].includes(state) ? 1.5 : 0.5,
      highShelfDb: state === 'HIGH_AROUSAL' ? -1.5 : -3.0
    },
    spatial: {
      roomSize: profile.roomSize,
      reverbMix: profile.reverbMix,
      baseDistance: profile.baseDistance,
      motionDepth: profile.motionDepth,
      motionSpeed: profile.motionSpeed,
      width: Number(Math.min(1, profile.motionDepth * 1.45).toFixed(2))
    },
    layers: [...loopLayers, ...triggerLayers],
    effect: profile.effect,
    libraryVersion: database.version,
    libraryAssetCount: database.assetCount
  };
}
