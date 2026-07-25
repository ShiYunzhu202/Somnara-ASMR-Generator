export const PRESETS = {
  stressed: {
    label: '清醒紧张', heartRate: 94, respiration: 20, systolic: 138, diastolic: 88,
    movement: 62, eyeActivity: 58, stress: 86, ambientNoise: 42,
    eeg: { beta: 0.64, alpha: 0.18, theta: 0.11, delta: 0.07 }
  },
  relaxing: {
    label: '逐渐放松', heartRate: 74, respiration: 14, systolic: 121, diastolic: 78,
    movement: 20, eyeActivity: 24, stress: 38, ambientNoise: 32,
    eeg: { beta: 0.20, alpha: 0.46, theta: 0.25, delta: 0.09 }
  },
  sleepOnset: {
    label: '疑似入睡', heartRate: 65, respiration: 11, systolic: 113, diastolic: 72,
    movement: 7, eyeActivity: 8, stress: 16, ambientNoise: 28,
    eeg: { beta: 0.08, alpha: 0.24, theta: 0.52, delta: 0.16 }
  },
  deepSleep: {
    label: '稳定睡眠', heartRate: 58, respiration: 9, systolic: 106, diastolic: 66,
    movement: 3, eyeActivity: 2, stress: 8, ambientNoise: 24,
    eeg: { beta: 0.04, alpha: 0.08, theta: 0.23, delta: 0.65 }
  },
  remLike: {
    label: 'REM-like', heartRate: 63, respiration: 12, systolic: 111, diastolic: 70,
    movement: 4, eyeActivity: 82, stress: 18, ambientNoise: 25,
    eeg: { beta: 0.25, alpha: 0.13, theta: 0.38, delta: 0.24 }
  },
  disturbed: {
    label: '受到干扰', heartRate: 82, respiration: 17, systolic: 130, diastolic: 83,
    movement: 48, eyeActivity: 42, stress: 68, ambientNoise: 72,
    eeg: { beta: 0.45, alpha: 0.24, theta: 0.20, delta: 0.11 }
  }
};
