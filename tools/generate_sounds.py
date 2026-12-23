#!/usr/bin/env python3
"""
Synthesizes crisp, musical, 100% original offline WAV sound effects for
ML Mastery v2.0.0 using only Python standard library modules.
"""

from __future__ import annotations

import math
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 22050
OUT_DIR = Path(__file__).resolve().parents[1] / "assets" / "sounds"


def write_wav(filename: str, samples: list[float]) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUT_DIR / filename
    with wave.open(str(path), "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for s in samples:
            clamped = max(-1.0, min(1.0, s))
            frames += struct.pack("<h", int(clamped * 32767))
        wf.writeframes(bytes(frames))
    print(f"Generated {path.name} ({path.stat().st_size:,} bytes)")


def tone(freq: float, duration: float, amp: float = 0.45, decay: float = 8.0, harmonics: bool = True) -> list[float]:
    n = int(SAMPLE_RATE * duration)
    out = []
    for i in range(n):
        t = i / SAMPLE_RATE
        # Smooth 4ms attack + exponential decay
        attack = min(1.0, t / 0.004)
        env = attack * math.exp(-decay * t)
        val = math.sin(2.0 * math.pi * freq * t)
        if harmonics:
            val += 0.30 * math.sin(2.0 * math.pi * freq * 2.0 * t) * math.exp(-decay * 1.4 * t)
            val += 0.12 * math.sin(2.0 * math.pi * freq * 3.0 * t) * math.exp(-decay * 2.0 * t)
        out.append(val * env * amp)
    return out


def mix_events(total_duration: float, events: list[tuple[float, list[float]]]) -> list[float]:
    total = int(SAMPLE_RATE * total_duration)
    buf = [0.0] * total
    for start_sec, seg in events:
        offset = int(start_sec * SAMPLE_RATE)
        for i, v in enumerate(seg):
            idx = offset + i
            if idx < total:
                buf[idx] += v
    # Gentle soft limiter
    peak = max((abs(x) for x in buf), default=1.0)
    if peak > 0.92:
        scale = 0.92 / peak
        buf = [x * scale for x in buf]
    return buf


def main() -> None:
    # 1. Soft tactile pop/click (55ms)
    tap_samples = mix_events(0.06, [
        (0.0, tone(680.0, 0.055, amp=0.35, decay=55.0, harmonics=False)),
        (0.0, tone(1120.0, 0.035, amp=0.18, decay=75.0, harmonics=False)),
    ])
    write_wav("tap.wav", tap_samples)

    # 2. Bright rising chime on correct answer (C5 -> E5 -> G5, 340ms)
    correct_samples = mix_events(0.36, [
        (0.00, tone(523.25, 0.16, amp=0.42, decay=11.0)),
        (0.07, tone(659.25, 0.18, amp=0.45, decay=10.0)),
        (0.14, tone(783.99, 0.22, amp=0.50, decay=8.5)),
    ])
    write_wav("correct.wav", correct_samples)

    # 3. Soft warm descending thud on incorrect answer (E3 -> C3, 280ms)
    wrong_samples = mix_events(0.28, [
        (0.00, tone(220.0, 0.14, amp=0.38, decay=14.0, harmonics=False)),
        (0.10, tone(164.81, 0.18, amp=0.42, decay=12.0, harmonics=False)),
    ])
    write_wav("wrong.wav", wrong_samples)

    # 4. Celebratory fanfare on lesson complete / streak milestone (C5-E5-G5-C6, 750ms)
    celebrate_samples = mix_events(0.76, [
        (0.00, tone(523.25, 0.22, amp=0.38, decay=7.0)),
        (0.09, tone(659.25, 0.24, amp=0.40, decay=6.5)),
        (0.18, tone(783.99, 0.26, amp=0.42, decay=6.0)),
        (0.28, tone(1046.50, 0.48, amp=0.50, decay=4.2)),
        (0.28, tone(523.25, 0.45, amp=0.25, decay=4.5)),
        (0.28, tone(783.99, 0.45, amp=0.25, decay=4.5)),
    ])
    write_wav("celebrate.wav", celebrate_samples)


if __name__ == "__main__":
    main()
