import { selectSoundscape } from './soundLibrary.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function analyzeBio(bio) {
  const calmHr = clamp01((100 - bio.heartRate) / 48);
  const calmResp = clamp01((22 - bio.respiration) / 14);
  const stillness = 1 - bio.movement / 100;
  const lowStress = 1 - bio.stress / 100;
  const slowWave = clamp01(bio.eeg.theta * 0.55 + bio.eeg.delta * 0.85);
  const betaPenalty = bio.eeg.beta;

  const relaxation = clamp(Math.round(100 * (
    calmHr * 0.20 + calmResp * 0.16 + stillness * 0.18 + lowStress * 0.22 +
    bio.eeg.alpha * 0.10 + slowWave * 0.22 - betaPenalty * 0.08
  )), 0, 100);

  const sleepLikelihood = clamp(Math.round(100 * (
    slowWave * 0.40 + stillness * 0.25 + calmHr * 0.12 + calmResp * 0.13 +
    lowStress * 0.10 - (bio.eyeActivity / 100) * 0.08
  )), 0, 100);

  let state = 'RELAXING';
  let stateLabel = '清醒放松';
  const ambientNoise = bio.ambientNoise ?? 30;
  const disturbanceDetected = ambientNoise > 58 && (bio.movement > 24 || bio.stress > 44 || bio.heartRate > 74);
  if (disturbanceDetected) {
    state = 'DISTURBED';
    stateLabel = '受到干扰';
  } else if (bio.movement > 38 || bio.stress > 67 || bio.heartRate > 88) {
    state = 'HIGH_AROUSAL';
    stateLabel = '清醒紧张';
  } else if (bio.eyeActivity > 65 && bio.movement < 15) {
    state = 'REM_LIKE'; stateLabel = 'REM-like 模拟状态';
  } else if (bio.eeg.delta > 0.48 && bio.movement < 10) {
    state = 'STABLE_SLEEP'; stateLabel = '稳定睡眠模拟状态';
  } else if (sleepLikelihood > 58 && bio.eeg.theta > 0.34) {
    state = 'SLEEP_ONSET'; stateLabel = '疑似入睡';
  }

  const reasons = [];
  if (bio.heartRate > 85) reasons.push('心率偏高'); else if (bio.heartRate < 68) reasons.push('心率趋缓');
  if (bio.respiration > 17) reasons.push('呼吸偏快'); else if (bio.respiration < 13) reasons.push('呼吸趋稳');
  if (bio.movement > 35) reasons.push('身体活动增加'); else if (bio.movement < 12) reasons.push('连续低活动');
  if (bio.eeg.beta > 0.4) reasons.push('Beta 占比升高');
  if (bio.eeg.theta > 0.38) reasons.push('Theta 占比升高');
  if (bio.eeg.delta > 0.45) reasons.push('Delta 占比升高');
  if (bio.eyeActivity > 65) reasons.push('眼动活动增强');
  if (ambientNoise > 58) reasons.push('环境噪声突增');

  return { state, stateLabel, relaxation, sleepLikelihood, reasons: reasons.slice(0, 4) };
}

export function composeSound(_bio, analysis, now = Date.now()) {
  const plan = selectSoundscape(analysis.state, now);
  plan.rationale = [
    ...analysis.reasons,
    `放松指数 ${analysis.relaxation}/100`,
    `入睡倾向评分 ${analysis.sleepLikelihood}/100`,
    `从 ${plan.libraryAssetCount} 种素材中动态选取 ${plan.layers.length} 层`
  ];
  plan.engine = '素材检索评分 + 参数化空间编排';
  plan.selectedNames = plan.layers.map((layer) => layer.name);
  return plan;
}
