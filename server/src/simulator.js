import { PRESETS } from './presets.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const jitter = (scale) => (Math.random() - 0.5) * scale;

export class BioSimulator {
  constructor() {
    this.mode = 'auto';
    this.speed = 1;
    this.elapsed = 0;
    this.presetName = 'stressed';
    this.current = structuredClone(PRESETS.stressed);
    this.manual = structuredClone(PRESETS.relaxing);
  }

  setMode(mode) {
    if (['auto', 'manual'].includes(mode)) this.mode = mode;
  }

  setSpeed(speed) {
    this.speed = clamp(Number(speed) || 1, 0.5, 4);
  }

  setPreset(name) {
    if (!PRESETS[name]) return;
    this.presetName = name;
    this.current = structuredClone(PRESETS[name]);
    this.manual = structuredClone(PRESETS[name]);
  }

  setManual(patch) {
    const eeg = { ...this.manual.eeg, ...(patch.eeg || {}) };
    this.manual = { ...this.manual, ...patch, eeg };
  }

  getAutoPreset() {
    const cycle = this.elapsed % 105;
    if (cycle < 15) return 'stressed';
    if (cycle < 35) return 'relaxing';
    if (cycle < 55) return 'sleepOnset';
    if (cycle < 78) return 'deepSleep';
    if (cycle < 87) return 'disturbed';
    return 'sleepOnset';
  }

  approach(value, target, rate, noise = 0) {
    return value + (target - value) * rate + jitter(noise);
  }

  tick(dtSeconds = 1) {
    this.elapsed += dtSeconds * this.speed;
    const targetName = this.mode === 'auto' ? this.getAutoPreset() : this.presetName;
    const target = this.mode === 'auto' ? PRESETS[targetName] : this.manual;
    this.presetName = targetName;

    const c = this.current;
    c.heartRate = this.approach(c.heartRate, target.heartRate, 0.12 * this.speed, 1.2);
    c.respiration = this.approach(c.respiration, target.respiration, 0.12 * this.speed, 0.3);
    c.systolic = this.approach(c.systolic, target.systolic, 0.10 * this.speed, 0.8);
    c.diastolic = this.approach(c.diastolic, target.diastolic, 0.10 * this.speed, 0.6);
    c.movement = this.approach(c.movement, target.movement, 0.18 * this.speed, 2.4);
    c.eyeActivity = this.approach(c.eyeActivity, target.eyeActivity, 0.16 * this.speed, 2.0);
    c.stress = this.approach(c.stress, target.stress, 0.12 * this.speed, 1.2);
    c.ambientNoise = this.approach(c.ambientNoise ?? 35, target.ambientNoise ?? 35, 0.22 * this.speed, 1.8);

    for (const band of ['beta', 'alpha', 'theta', 'delta']) {
      c.eeg[band] = this.approach(c.eeg[band], target.eeg[band], 0.15 * this.speed, 0.012);
    }
    const total = Object.values(c.eeg).reduce((a, b) => a + b, 0);
    for (const band of Object.keys(c.eeg)) c.eeg[band] = clamp(c.eeg[band] / total, 0, 1);

    return {
      profile: targetName,
      profileLabel: PRESETS[targetName].label,
      mode: this.mode,
      speed: this.speed,
      heartRate: Math.round(clamp(c.heartRate, 45, 130)),
      respiration: Number(clamp(c.respiration, 6, 30).toFixed(1)),
      systolic: Math.round(clamp(c.systolic, 85, 180)),
      diastolic: Math.round(clamp(c.diastolic, 50, 120)),
      movement: Math.round(clamp(c.movement, 0, 100)),
      eyeActivity: Math.round(clamp(c.eyeActivity, 0, 100)),
      stress: Math.round(clamp(c.stress, 0, 100)),
      ambientNoise: Math.round(clamp(c.ambientNoise ?? 35, 18, 90)),
      eeg: Object.fromEntries(Object.entries(c.eeg).map(([k, v]) => [k, Number(v.toFixed(3))]))
    };
  }
}
