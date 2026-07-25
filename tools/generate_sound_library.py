from __future__ import annotations

import json
import math
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "client" / "public" / "sounds"
DB = ROOT / "server" / "data" / "sound-library.json"
SR = 48000
RNG = np.random.default_rng(260723)


def clamp_audio(x: np.ndarray, peak: float = 0.88) -> np.ndarray:
    x = np.nan_to_num(x)
    x -= np.mean(x, axis=0, keepdims=True)
    current = float(np.max(np.abs(x))) or 1.0
    return (x / current * peak).astype(np.float32)


def stereo(mono: np.ndarray, width: float = 0.2, phase_shift: int = 71) -> np.ndarray:
    delayed = np.roll(mono, phase_shift)
    left = mono * (1 - width * 0.25) + delayed * width * 0.25
    right = delayed * (1 - width * 0.25) + mono * width * 0.25
    return np.column_stack([left, right])


def filter_audio(x: np.ndarray, kind: str, cutoff, order: int = 4) -> np.ndarray:
    if kind in {"lowpass", "highpass"}:
        sos = butter(order, cutoff, btype=kind, fs=SR, output="sos")
    else:
        sos = butter(order, cutoff, btype="bandpass", fs=SR, output="sos")
    return sosfilt(sos, x, axis=0)


def colored_noise(seconds: float, beta: float = 1.0) -> np.ndarray:
    n = int(seconds * SR)
    freqs = np.fft.rfftfreq(n)
    freqs[0] = freqs[1]
    mag = 1 / np.power(freqs, beta / 2)
    phases = RNG.uniform(0, 2 * np.pi, len(freqs))
    spectrum = mag * np.exp(1j * phases)
    signal = np.fft.irfft(spectrum, n=n)
    return signal / (np.std(signal) + 1e-8)


def smooth_random(seconds: float, rate_hz: float = 0.12, depth: float = 0.6) -> np.ndarray:
    n = int(seconds * SR)
    points = max(4, int(seconds * rate_hz) + 3)
    anchors = RNG.uniform(1 - depth, 1, points)
    xp = np.linspace(0, n - 1, points)
    return np.interp(np.arange(n), xp, anchors)


def add_event(track: np.ndarray, start_s: float, sound: np.ndarray, pan: float = 0.0, gain: float = 1.0):
    start = int(start_s * SR)
    if start >= len(track):
        return
    end = min(len(track), start + len(sound))
    sound = sound[: end - start]
    if sound.ndim == 1:
        angle = (pan + 1) * math.pi / 4
        sound = np.column_stack([sound * math.cos(angle), sound * math.sin(angle)])
    track[start:end] += sound * gain


def damped_tone(freq: float, seconds: float, decay: float = 12, noise: float = 0.0) -> np.ndarray:
    t = np.arange(int(seconds * SR)) / SR
    env = np.exp(-decay * t)
    sig = np.sin(2 * np.pi * freq * t) * env
    if noise:
        sig += RNG.standard_normal(len(t)) * noise * env
    return sig


def chirp_event(f0: float, f1: float, seconds: float, wobble: float = 0.0) -> np.ndarray:
    t = np.arange(int(seconds * SR)) / SR
    k = (f1 - f0) / max(seconds, 1e-6)
    phase = 2 * np.pi * (f0 * t + 0.5 * k * t**2)
    if wobble:
        phase += wobble * np.sin(2 * np.pi * 12 * t)
    env = np.sin(np.pi * np.clip(t / seconds, 0, 1)) ** 1.5
    return np.sin(phase) * env


def make_seamless(x: np.ndarray, fade_s: float = 0.6) -> np.ndarray:
    n = min(int(fade_s * SR), len(x) // 4)
    if n <= 1:
        return x
    fade = np.linspace(0, 1, n)[:, None]
    blend = x[:n] * fade + x[-n:] * (1 - fade)
    y = x.copy()
    y[:n] = blend
    y[-n:] = blend
    return y


def loop_light_rain(sec=12):
    n = int(sec * SR)
    base = filter_audio(colored_noise(sec, 0.3), "bandpass", [600, 8500]) * 0.18
    out = stereo(base, 0.55)
    for s in RNG.uniform(0, sec, 90):
        drop = damped_tone(RNG.uniform(1300, 5200), RNG.uniform(0.025, 0.08), decay=45, noise=0.35)
        add_event(out, float(s), drop, float(RNG.uniform(-1, 1)), float(RNG.uniform(0.03, 0.12)))
    out *= smooth_random(sec, 0.4, 0.2)[:, None]
    return out


def loop_heavy_rain(sec=12):
    broad = filter_audio(colored_noise(sec, 0.15), "bandpass", [180, 12000]) * 0.3
    rumble = filter_audio(colored_noise(sec, 1.8), "lowpass", 300) * 0.16
    out = stereo(broad + rumble, 0.65)
    for s in RNG.uniform(0, sec, 220):
        drop = damped_tone(RNG.uniform(700, 5000), RNG.uniform(0.018, 0.055), decay=55, noise=0.5)
        add_event(out, float(s), drop, float(RNG.uniform(-1, 1)), float(RNG.uniform(0.025, 0.09)))
    return out


def loop_rain_window(sec=12):
    base = filter_audio(colored_noise(sec, 0.5), "bandpass", [350, 6500]) * 0.17
    out = stereo(base, 0.35)
    for s in RNG.uniform(0, sec, 55):
        f = RNG.uniform(900, 3800)
        drop = damped_tone(f, 0.12, decay=24, noise=0.12) + 0.35 * damped_tone(f * 1.6, 0.12, decay=32)
        add_event(out, float(s), drop, float(RNG.uniform(-0.9, 0.9)), float(RNG.uniform(0.06, 0.22)))
    return out


def loop_ocean(sec=12):
    n = int(sec * SR)
    t = np.arange(n) / SR
    noise = filter_audio(colored_noise(sec, 0.7), "bandpass", [90, 4300])
    env = 0.18 + 0.52 * (0.5 + 0.5 * np.sin(2*np.pi*0.085*t - 1.1))**2
    foam = filter_audio(colored_noise(sec, 0.15), "highpass", 1200) * (env**1.7) * 0.14
    low = filter_audio(colored_noise(sec, 1.8), "lowpass", 180) * env * 0.24
    return stereo(noise * env * 0.19 + foam + low, 0.55)


def loop_stream(sec=12):
    base = filter_audio(colored_noise(sec, 0.45), "bandpass", [250, 7200]) * 0.24
    out = stereo(base, 0.5)
    for s in RNG.uniform(0, sec, 70):
        bubble = chirp_event(RNG.uniform(200, 700), RNG.uniform(800, 2400), RNG.uniform(0.03, 0.09))
        add_event(out, float(s), bubble, float(RNG.uniform(-1, 1)), float(RNG.uniform(0.025, 0.11)))
    return out


def loop_waterfall(sec=12):
    low = filter_audio(colored_noise(sec, 1.2), "bandpass", [70, 900]) * 0.25
    mist = filter_audio(colored_noise(sec, 0.1), "bandpass", [700, 11000]) * 0.22
    return stereo(low + mist, 0.72)


def loop_forest(sec=12):
    n = int(sec * SR)
    breeze = filter_audio(colored_noise(sec, 1.25), "bandpass", [90, 2600]) * smooth_random(sec, 0.16, 0.65) * 0.19
    leaves = filter_audio(colored_noise(sec, 0.15), "bandpass", [1700, 9000]) * smooth_random(sec, 0.65, 0.75) * 0.09
    out = stereo(breeze + leaves, 0.65)
    for s in RNG.uniform(0.5, sec-0.5, 9):
        bird = chirp_event(RNG.uniform(1800, 3300), RNG.uniform(2600, 5200), RNG.uniform(0.08, 0.18), 0.4)
        add_event(out, float(s), bird, float(RNG.uniform(-1, 1)), float(RNG.uniform(0.025, 0.08)))
    return out


def loop_wind(sec=12):
    noise = filter_audio(colored_noise(sec, 1.3), "bandpass", [50, 1900])
    env = smooth_random(sec, 0.10, 0.82)
    airy = filter_audio(colored_noise(sec, 0.4), "bandpass", [900, 5200]) * smooth_random(sec, 0.22, 0.85)
    return stereo(noise * env * 0.24 + airy * 0.045, 0.72)


def loop_crickets(sec=12):
    n = int(sec * SR)
    out = stereo(filter_audio(colored_noise(sec, 1.0), "bandpass", [180, 1200]) * 0.025, 0.4)
    for start in np.arange(0.15, sec, 0.34):
        if RNG.random() < 0.18:
            continue
        f = RNG.uniform(4300, 6800)
        dur = RNG.uniform(0.07, 0.16)
        t = np.arange(int(dur*SR))/SR
        pulse = np.sin(2*np.pi*f*t) * (0.45+0.55*np.sin(2*np.pi*38*t)**2) * np.sin(np.pi*t/dur)
        add_event(out, float(start+RNG.uniform(-0.04,0.04)), pulse, float(RNG.uniform(-1,1)), float(RNG.uniform(0.03,0.1)))
    return out


def loop_birds(sec=12):
    out = stereo(filter_audio(colored_noise(sec, 1.0), "bandpass", [100, 1400]) * 0.035, 0.55)
    for s in RNG.uniform(0.2, sec-0.4, 20):
        f0 = RNG.uniform(1300, 3900)
        f1 = f0 * RNG.uniform(0.7, 1.7)
        bird = chirp_event(f0, f1, RNG.uniform(0.12, 0.42), wobble=RNG.uniform(0.2, 1.0))
        add_event(out, float(s), bird, float(RNG.uniform(-1,1)), float(RNG.uniform(0.035,0.12)))
    return out


def loop_fire(sec=12):
    n = int(sec*SR)
    rumble = filter_audio(colored_noise(sec, 1.7), "bandpass", [35, 400]) * 0.13
    out = stereo(rumble, 0.35)
    for s in RNG.uniform(0, sec, 110):
        crack = filter_audio(RNG.standard_normal(int(RNG.uniform(0.006,0.045)*SR)), "highpass", 900)
        env = np.exp(-np.linspace(0, 7, len(crack)))
        add_event(out, float(s), crack*env, float(RNG.uniform(-0.9,0.9)), float(RNG.uniform(0.025,0.15)))
    return out


def loop_thunder(sec=12):
    n = int(sec*SR)
    t = np.arange(n)/SR
    out = stereo(filter_audio(colored_noise(sec, 1.5), "lowpass", 450) * 0.035, 0.6)
    for s in [1.2, 7.1]:
        idx = np.maximum(t-s, 0)
        env = (t>=s)*np.exp(-idx*0.7)*(1-np.exp(-idx*4.5))
        rumble = filter_audio(colored_noise(sec, 2.1), "lowpass", 170) * env * 0.52
        out += stereo(rumble, 0.75, 113)
    return out


def loop_cave(sec=12):
    out = stereo(filter_audio(colored_noise(sec, 1.8), "lowpass", 420)*0.035, 0.8)
    for s in np.arange(0.8, sec, 1.65):
        f = RNG.uniform(700,1800)
        drop = damped_tone(f, 0.8, decay=8, noise=0.03)
        echo = np.zeros(int(1.3*SR))
        echo[:len(drop)] += drop
        for delay,g in [(0.18,0.43),(0.39,0.24),(0.72,0.12)]:
            d=int(delay*SR); echo[d:d+min(len(drop),len(echo)-d)] += drop[:len(echo)-d]*g
        add_event(out, float(s+RNG.uniform(-0.18,0.18)), echo, float(RNG.uniform(-0.8,0.8)), 0.12)
    return out


def loop_underwater(sec=12):
    n=int(sec*SR); t=np.arange(n)/SR
    body=filter_audio(colored_noise(sec,1.8),"lowpass",650)*0.15
    tone=np.sin(2*np.pi*(78+4*np.sin(2*np.pi*0.07*t))*t)*0.035
    out=stereo(body+tone,0.75)
    for s in RNG.uniform(0,sec,25):
        bubble=chirp_event(RNG.uniform(90,260),RNG.uniform(500,1200),RNG.uniform(0.08,0.25))
        add_event(out,float(s),bubble,float(RNG.uniform(-1,1)),float(RNG.uniform(0.02,0.08)))
    return out


def loop_colored(sec=12,beta=1.0):
    return stereo(colored_noise(sec,beta)*0.22,0.12)


def loop_fan(sec=12):
    n=int(sec*SR); t=np.arange(n)/SR
    hum=sum(np.sin(2*np.pi*f*t)*a for f,a in [(58,0.09),(116,0.045),(174,0.02),(232,0.012)])
    airflow=filter_audio(colored_noise(sec,1.0),"bandpass",[80,2400])*0.11
    blades=np.sin(2*np.pi*8.7*t)*0.015
    return stereo(hum+airflow+blades,0.25)


def loop_ac(sec=12):
    n=int(sec*SR); t=np.arange(n)/SR
    hum=sum(np.sin(2*np.pi*f*t)*a for f,a in [(50,0.08),(100,0.042),(150,0.018),(250,0.009)])
    airflow=filter_audio(colored_noise(sec,1.15),"bandpass",[90,3200])*0.12*smooth_random(sec,0.08,0.18)
    return stereo(hum+airflow,0.2)


def loop_train(sec=12):
    n=int(sec*SR); t=np.arange(n)/SR
    roll=filter_audio(colored_noise(sec,1.55),"bandpass",[25,700])*0.18
    cabin=filter_audio(colored_noise(sec,0.8),"bandpass",[300,3600])*0.05
    out=stereo(roll+cabin,0.52)
    for s in np.arange(0.1,sec,0.72):
        pair=damped_tone(115,0.16,decay=18,noise=0.2)+0.5*damped_tone(240,0.16,decay=24)
        add_event(out,float(s),pair,float(RNG.uniform(-0.5,0.5)),0.09)
        add_event(out,float(s+0.17),pair,float(RNG.uniform(-0.5,0.5)),0.07)
    return out


def loop_airplane(sec=12):
    n=int(sec*SR); t=np.arange(n)/SR
    engine=sum(np.sin(2*np.pi*f*t)*a for f,a in [(72,0.065),(144,0.035),(216,0.018),(288,0.01)])
    cabin=filter_audio(colored_noise(sec,1.05),"bandpass",[45,4200])*0.16
    slow=1+0.06*np.sin(2*np.pi*0.08*t)
    return stereo((engine+cabin)*slow,0.22)


def one_clock():
    return stereo(damped_tone(2100,0.12,decay=38,noise=0.07)+0.4*damped_tone(900,0.12,decay=25),0.55)


def one_keyboard():
    n=int(0.18*SR); x=filter_audio(RNG.standard_normal(n),"bandpass",[450,6800]); env=np.exp(-np.linspace(0,11,n)); return stereo(x*env,0.65)


def one_page():
    sec=1.25; n=int(sec*SR); t=np.arange(n)/SR; x=filter_audio(RNG.standard_normal(n),"bandpass",[550,9000]); env=np.sin(np.pi*np.clip(t/sec,0,1))**1.4; env*=0.3+0.7*np.sin(np.pi*np.clip(t/sec,0,1)); return stereo(x*env*0.28,0.8,199)


def one_pencil():
    sec=1.4; n=int(sec*SR); x=filter_audio(RNG.standard_normal(n),"bandpass",[900,7800]); env=smooth_random(sec,7,0.8)*np.sin(np.pi*np.arange(n)/n); return stereo(x*env*0.15,0.45)


def one_wood():
    a = damped_tone(270, 0.34, decay=17, noise=0.3)
    b = damped_tone(520, 0.24, decay=26)
    a[:len(b)] += 0.55 * b
    return stereo(a, 0.55)


def one_glass():
    base = damped_tone(1460, 1.1, decay=4.8)
    second = damped_tone(2930, 0.8, decay=6.5)
    third = damped_tone(4380, 0.5, decay=9)
    base[:len(second)] += 0.45 * second
    base[:len(third)] += 0.18 * third
    return stereo(base, 0.72)


def one_fabric():
    sec=1.8; n=int(sec*SR); x=filter_audio(RNG.standard_normal(n),"bandpass",[220,5200]); env=np.sin(np.pi*np.arange(n)/n)**1.2*smooth_random(sec,3,0.65); return stereo(x*env*0.16,0.75,277)


def one_heartbeat():
    sec=1.1; n=int(sec*SR); out=np.zeros(n)
    for start,f,g in [(0.08,58,1),(0.27,46,0.65)]:
        tone=damped_tone(f,0.34,decay=13,noise=0.05); i=int(start*SR); out[i:i+len(tone)]+=tone*g
    return stereo(filter_audio(out,"lowpass",180),0.1)


ASSETS = [
    ("light-rain", "轻柔细雨", "nature", "loop", loop_light_rain, ["rain","continuous","masking","soft"], "mid-high", 0.12, 0.75, ["HIGH_AROUSAL","RELAXING","SLEEP_ONSET","DISTURBED"]),
    ("heavy-rain", "厚重雨幕", "nature", "loop", loop_heavy_rain, ["rain","dense","masking"], "full", 0.20, 0.95, ["HIGH_AROUSAL","DISTURBED"]),
    ("rain-window", "雨落窗面", "nature", "loop", loop_rain_window, ["rain","window","asmr","droplets"], "mid-high", 0.22, 0.72, ["RELAXING","SLEEP_ONSET"]),
    ("ocean-waves", "缓慢海浪", "nature", "loop", loop_ocean, ["water","ocean","slow","continuous"], "low-mid", 0.10, 0.70, ["RELAXING","SLEEP_ONSET"]),
    ("river-stream", "林间溪流", "nature", "loop", loop_stream, ["water","stream","bubbles","continuous"], "mid", 0.16, 0.65, ["RELAXING","SLEEP_ONSET"]),
    ("waterfall-mist", "远处瀑布", "nature", "loop", loop_waterfall, ["water","masking","dense","continuous"], "full", 0.18, 0.90, ["HIGH_AROUSAL","DISTURBED"]),
    ("forest-breeze", "森林微风", "nature", "loop", loop_forest, ["forest","leaves","birds","organic"], "mid", 0.18, 0.48, ["RELAXING"]),
    ("soft-wind", "柔和风声", "nature", "loop", loop_wind, ["wind","slow","continuous","airy"], "low-mid", 0.08, 0.55, ["RELAXING","SLEEP_ONSET","STABLE_SLEEP"]),
    ("night-crickets", "夜间虫鸣", "nature", "loop", loop_crickets, ["night","crickets","rhythmic","high"], "high", 0.34, 0.25, ["RELAXING"]),
    ("dawn-birds", "清晨鸟鸣", "nature", "loop", loop_birds, ["birds","morning","organic","bright"], "mid-high", 0.42, 0.15, ["RELAXING"]),
    ("fireplace", "壁炉燃烧", "nature", "loop", loop_fire, ["fire","warm","crackle","asmr"], "low-mid", 0.20, 0.52, ["RELAXING","SLEEP_ONSET"]),
    ("distant-thunder", "远方雷声", "nature", "loop", loop_thunder, ["thunder","low","dramatic","masking"], "low", 0.40, 0.68, ["HIGH_AROUSAL","DISTURBED"]),
    ("cave-drops", "洞穴滴水", "nature", "loop", loop_cave, ["cave","drops","reverb","sparse"], "mid", 0.22, 0.28, ["RELAXING","SLEEP_ONSET"]),
    ("underwater", "水下低鸣", "nature", "loop", loop_underwater, ["underwater","low","deep","continuous"], "low-mid", 0.10, 0.58, ["SLEEP_ONSET","STABLE_SLEEP","REM_LIKE"]),
    ("brown-noise", "棕噪声", "noise", "loop", lambda: loop_colored(beta=2.0), ["noise","low","continuous","masking"], "low", 0.02, 0.92, ["HIGH_AROUSAL","SLEEP_ONSET","STABLE_SLEEP","REM_LIKE","DISTURBED"]),
    ("pink-noise", "粉红噪声", "noise", "loop", lambda: loop_colored(beta=1.0), ["noise","balanced","continuous","masking"], "full", 0.05, 0.88, ["HIGH_AROUSAL","RELAXING","SLEEP_ONSET","STABLE_SLEEP","DISTURBED"]),
    ("bedroom-fan", "卧室风扇", "machine", "loop", loop_fan, ["fan","hum","steady","continuous"], "low-mid", 0.04, 0.78, ["SLEEP_ONSET","STABLE_SLEEP","REM_LIKE"]),
    ("air-conditioner", "空调气流", "machine", "loop", loop_ac, ["airflow","hum","steady","continuous"], "low-mid", 0.04, 0.76, ["SLEEP_ONSET","STABLE_SLEEP","REM_LIKE"]),
    ("train-cabin", "列车车厢", "machine", "loop", loop_train, ["train","cabin","rhythmic","low"], "low-mid", 0.16, 0.58, ["RELAXING","SLEEP_ONSET"]),
    ("airplane-cabin", "飞机舱内", "machine", "loop", loop_airplane, ["airplane","cabin","hum","masking"], "low-mid", 0.06, 0.80, ["SLEEP_ONSET","STABLE_SLEEP","REM_LIKE"]),
    ("clock-tick", "轻柔钟表", "object", "oneShot", one_clock, ["clock","tick","rhythmic","asmr"], "mid-high", 0.35, 0.08, ["RELAXING"]),
    ("keyboard-soft", "柔和键盘", "object", "oneShot", one_keyboard, ["keyboard","typing","click","asmr"], "mid-high", 0.48, 0.05, ["RELAXING"]),
    ("page-turn", "翻书声", "object", "oneShot", one_page, ["paper","page","soft","asmr"], "mid-high", 0.24, 0.08, ["RELAXING","SLEEP_ONSET"]),
    ("pencil-writing", "铅笔书写", "object", "oneShot", one_pencil, ["writing","pencil","texture","asmr"], "mid-high", 0.26, 0.06, ["RELAXING"]),
    ("wood-tap", "木质轻敲", "object", "oneShot", one_wood, ["wood","tap","warm","asmr"], "low-mid", 0.23, 0.10, ["HIGH_AROUSAL","RELAXING","SLEEP_ONSET"]),
    ("glass-tap", "玻璃轻敲", "object", "oneShot", one_glass, ["glass","tap","bright","asmr"], "high", 0.52, 0.04, ["RELAXING"]),
    ("fabric-brush", "织物轻刷", "object", "oneShot", one_fabric, ["fabric","brush","soft","asmr"], "mid-high", 0.18, 0.08, ["RELAXING","SLEEP_ONSET"]),
    ("heartbeat", "低沉心跳", "body", "oneShot", one_heartbeat, ["heartbeat","low","rhythmic","body"], "low", 0.20, 0.05, ["HIGH_AROUSAL","RELAXING"]),
]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    DB.parent.mkdir(parents=True, exist_ok=True)
    records = []
    for idx, (asset_id, name, category, kind, fn, tags, freq, stimulation, masking, states) in enumerate(ASSETS, 1):
        print(f"[{idx:02d}/{len(ASSETS)}] {asset_id}")
        audio = fn()
        if kind == "loop":
            audio = make_seamless(audio)
        audio = clamp_audio(audio, 0.78 if kind == "loop" else 0.86)
        wav_path = OUT / f"{asset_id}.wav"
        ogg_path = OUT / f"{asset_id}.ogg"
        sf.write(wav_path, audio, SR, subtype="PCM_16")
        subprocess.run([
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav_path),
            "-c:a", "libvorbis", "-q:a", "5", str(ogg_path)
        ], check=True)
        wav_path.unlink()
        duration = round(len(audio) / SR, 2)
        records.append({
            "id": asset_id,
            "name": name,
            "category": category,
            "type": kind,
            "url": f"/sounds/{asset_id}.ogg",
            "durationSec": duration,
            "sampleRate": SR,
            "channels": 2,
            "frequencyProfile": freq,
            "tags": tags,
            "stimulation": stimulation,
            "masking": masking,
            "recommendedStates": states,
            "license": "Original procedural demo asset",
            "source": "SomnaLoop procedural synthesis",
            "sourceUrl": None,
            "attributionRequired": False,
            "productionNote": "Hackathon demo asset; replace with verified field recording for production if desired."
        })
    DB.write_text(json.dumps({
        "version": 2,
        "generatedAt": "2026-07-23",
        "assetCount": len(records),
        "assets": records,
        "externalDiscoverySources": [
            {"name": "Openverse", "url": "https://openverse.org/", "note": "Search and verify each work license before redistribution."},
            {"name": "Freesound", "url": "https://freesound.org/", "note": "Prefer CC0 or keep required attribution metadata."}
        ]
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Generated {len(records)} assets in {OUT}")


if __name__ == "__main__":
    main()
