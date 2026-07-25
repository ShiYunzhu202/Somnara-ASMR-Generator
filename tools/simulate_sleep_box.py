#!/usr/bin/env python3
"""
仿真 T5AI 睡眠盒子整晚遥测数据。

用法：
  python tools/simulate_sleep_box.py --device t5ai-sleep-box-001 --points 180 --interval 10

默认参数模拟 30 分钟、每 10 秒一点的睡眠数据，覆盖 WAKE/REM/浅睡/深睡、
一次呼吸暂停和若干咳嗽/微觉醒事件。
"""

import argparse
import math
import random
import requests
import time

API_BASE = "http://localhost:3001/api/device"
DEVICE_ID = "t5ai-sleep-box-001"

STAGES = {
    "wake": 0,
    "rem": 1,
    "light": 2,
    "deep": 3,
}


def generate_breath_signal(t: float, stage: str, apnea: bool = False) -> tuple[float, float, float]:
    """生成呼吸率、潮气深度、I:E 比。"""
    base_rate = {"wake": 16.0, "rem": 15.0, "light": 12.0, "deep": 9.0}[stage]
    if apnea:
        rate = 0.0
        depth = 0.0
        ie = 1.0
    else:
        rate = base_rate + 2.0 * math.sin(t * 0.05) + random.uniform(-0.5, 0.5)
        depth = {"wake": 0.6, "rem": 0.5, "light": 0.55, "deep": 0.7}[stage]
        depth += 0.05 * math.sin(t * 0.1) + random.uniform(-0.03, 0.03)
        depth = max(0.1, min(1.0, depth))
        ie = 1.3 + random.uniform(-0.1, 0.1)
    return rate, depth, ie


def choose_stage(t: float, total: float) -> str:
    """按时间推进睡眠分期。"""
    progress = t / total
    if progress < 0.1:
        return "wake"
    if progress < 0.25:
        return "light"
    if progress < 0.45:
        return "deep"
    if progress < 0.55:
        return "light"
    if progress < 0.75:
        return "rem"
    if progress < 0.85:
        return "deep"
    if progress < 0.95:
        return "light"
    return "wake"


def main():
    parser = argparse.ArgumentParser(description="Simulate T5AI sleep box telemetry")
    parser.add_argument("--device", default=DEVICE_ID, help="Device ID")
    parser.add_argument("--points", type=int, default=180, help="Number of telemetry points")
    parser.add_argument("--interval", type=int, default=10, help="Seconds between points")
    parser.add_argument("--fast", action="store_true", help="Send as fast as possible (no sleep)")
    args = parser.parse_args()

    # Register device
    r = requests.post(
        f"{API_BASE}/register",
        json={"deviceId": args.device, "model": "T5AI-CORE_V101", "version": "1.0.0"},
        timeout=10,
    )
    print(f"register: {r.status_code} {r.text}")

    total = args.points * args.interval
    apnea_start = int(args.points * 0.35)
    apnea_end = int(args.points * 0.37)
    cough_points = {int(args.points * 0.22), int(args.points * 0.60)}
    arousal_points = {int(args.points * 0.50), int(args.points * 0.78)}

    start_ts = int(time.time() * 1000)

    for i in range(args.points):
        t = i * args.interval
        stage = choose_stage(t, total)
        apnea = apnea_start <= i < apnea_end
        rate, depth, ie = generate_breath_signal(t, stage, apnea)

        brv = 45 if stage == "deep" else (75 if stage == "wake" else 60)
        brv += random.randint(-5, 5)
        brv = max(0, min(100, brv))

        cough = 1 if i in cough_points else 0
        arousal = 1 if i in arousal_points else 0
        ahi = (i - apnea_start + 1) * 60.0 / max(t, 1) if i >= apnea_start else 0.0
        cs_pattern = 1 if 0.55 < t / total < 0.65 and i % 20 < 5 else 0

        payload = {
            "deviceId": args.device,
            "ts": start_ts + t * 1000,
            "respirationRate": round(rate, 2),
            "tidalDepth": round(depth, 3),
            "ieRatio": round(ie, 2),
            "brvScore": round(brv, 1),
            "sleepStage": STAGES[stage],
            "apneaEvent": 1 if apnea else 0,
            "coughCount": cough,
            "arousalCount": arousal,
            "ahiIndex": round(ahi, 2),
            "csPattern": cs_pattern,
        }

        r = requests.post(f"{API_BASE}/telemetry", json=payload, timeout=10)
        if r.status_code != 200:
            print(f"telemetry {i} failed: {r.status_code} {r.text}")
        elif i % 30 == 0:
            print(f"[{i:03d}/{args.points}] stage={stage} rate={rate:.1f} depth={depth:.2f}")

        if not args.fast:
            time.sleep(0.05)  # 实际测试不需要等满 interval

    # Verify results
    print("\n--- verification ---")
    r = requests.get(f"{API_BASE}/telemetry/latest?deviceId={args.device}", timeout=10)
    print(f"latest telemetry: {r.status_code} {r.text[:200]}")

    r = requests.get(f"{API_BASE}/sessions?deviceId={args.device}", timeout=10)
    print(f"sessions: {r.status_code} {r.text[:300]}")

    print("Simulation done.")


if __name__ == "__main__":
    main()
