#!/usr/bin/env python3
"""
Standalone Lesson Media Generator for ML Intuition Studio (`learn ml.app`).

Takes a lesson narration script JSON (or one of the built-in starter lessons),
synthesizes a local offline voiceover using Sherpa-ONNX (Kokoro or Piper VITS),
renders a matching dark-obsidian (#0B0F19) 3Blue1Brown-style Manim animation,
and saves the outputs directly into:
  - web/public/audio/<lesson-id>.wav
  - web/public/videos/<lesson-id>.mp4

Prerequisites (install in a Python venv):
  pip install sherpa-onnx soundfile manim

Example usage:
  python web/scripts/generate_lesson.py \\
      --lesson gradient-descent \\
      --model-type kokoro \\
      --model-dir ./models/kokoro-en-v0_19

  # Audio only (skip Manim render):
  python web/scripts/generate_lesson.py --lesson attention-transformers --audio-only
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

STUDIO_ROOT = Path(__file__).resolve().parents[1]
PUBLIC_AUDIO_DIR = STUDIO_ROOT / "public" / "audio"
PUBLIC_VIDEOS_DIR = STUDIO_ROOT / "public" / "videos"

DEFAULT_SCRIPTS: dict[str, dict[str, object]] = {
    "gradient-descent": {
        "title": "Gradient Descent",
        "equation": r"\theta_{\text{next}} = \theta - \eta \nabla \mathcal{L}(\theta)",
        "narration": (
            "Imagine being dropped onto a misty mountain valley at night. "
            "In machine learning, altitude is error, called the loss landscape, and your position represents model parameters. "
            "Even in thick fog, you feel the slope beneath your boots. That slope is the gradient: it points steeply uphill, "
            "so we step in the opposite direction. Your stride length is the learning rate. "
            "As the marble approaches the valley floor, the slope flattens toward zero and updates brake smoothly at the minimum."
        ),
    },
    "bias-variance": {
        "title": "Bias-Variance Tradeoff",
        "equation": r"\mathbb{E}[\text{Error}] = \text{Bias}^2 + \text{Variance} + \sigma_{\text{noise}}^2",
        "narration": (
            "Picture two archers aiming at a glowing bullseye. "
            "High bias is a tight cluster of arrows landing systematically off-center, like a rigid straight line underfitting a curved wave. "
            "High variance is a nervous archer scattering wildly with every tiny gust, like a high-degree polynomial memorizing random noise. "
            "The sweet spot lives at the bottom of the U-shaped test error curve."
        ),
    },
    "attention-transformers": {
        "title": "Attention & Transformers",
        "equation": r"\text{Attention}(Q,K,V) = \text{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V",
        "narration": (
            "Read the sentence: The trophy did not fit in the suitcase because it was too big. "
            "Transformers let every word shine a direct spotlight across the entire sentence. "
            "Each word broadcasts a Query asking what it needs, a Key advertising what it contains, and a Value holding its meaning. "
            "Softmax turns Query-Key dot products into glowing spotlight weights so meaning emerges directly from context."
        ),
    },
}


def synthesize_sherpa_onnx(
    text: str,
    out_wav: Path,
    model_type: str,
    model_dir: Path,
    speaker_id: int = 0,
    speed: float = 1.0,
) -> Path:
    """Synthesize narration locally via Sherpa-ONNX (Kokoro or Piper VITS)."""
    try:
        import sherpa_onnx  # type: ignore
        import soundfile as sf  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "Missing dependencies. Install with: pip install sherpa-onnx soundfile"
        ) from exc

    if model_type == "kokoro":
        tts_config = sherpa_onnx.OfflineTtsConfig(
            model=sherpa_onnx.OfflineTtsModelConfig(
                kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
                    model=str(model_dir / "model.onnx"),
                    voices=str(model_dir / "voices.bin"),
                    tokens=str(model_dir / "tokens.txt"),
                    data_dir=str(model_dir / "espeak-ng-data"),
                ),
                num_threads=4,
            ),
            max_num_sentences=1,
        )
    elif model_type == "piper":
        onnx_files = list(model_dir.glob("*.onnx"))
        if not onnx_files:
            raise FileNotFoundError(f"No Piper .onnx model found in {model_dir}")
        tts_config = sherpa_onnx.OfflineTtsConfig(
            model=sherpa_onnx.OfflineTtsModelConfig(
                vits=sherpa_onnx.OfflineTtsVitsModelConfig(
                    model=str(onnx_files[0]),
                    tokens=str(model_dir / "tokens.txt"),
                    data_dir=str(model_dir / "espeak-ng-data"),
                ),
                num_threads=4,
            ),
            max_num_sentences=1,
        )
    else:
        raise ValueError(f"Unsupported model_type: {model_type} (use 'kokoro' or 'piper')")

    if not tts_config.validate():
        raise RuntimeError(f"Invalid Sherpa-ONNX TTS config for model_dir={model_dir}")

    tts = sherpa_onnx.OfflineTts(tts_config)
    audio = tts.generate(text, sid=speaker_id, speed=speed)
    if len(audio.samples) == 0:
        raise RuntimeError("Sherpa-ONNX returned empty audio samples.")

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(out_wav), audio.samples, samplerate=audio.sample_rate)
    print(f"[audio] Saved Sherpa-ONNX voiceover -> {out_wav} ({audio.sample_rate} Hz)")
    return out_wav


MANIM_SCENE_TEMPLATE = '''
from manim import *

config.background_color = "#0B0F19"

class IntuitionScene(Scene):
    def construct(self):
        title = Text("{title}", font_size=46, color="#00F0FF").to_edge(UP, buff=0.6)
        formula = MathTex(r"{equation}", font_size=44, color="#E2E8F0").next_to(title, DOWN, buff=0.4)

        axes = Axes(
            x_range=[-3, 3, 1],
            y_range=[0, 8, 2],
            x_length=8.5,
            y_length=3.6,
            axis_config={{"color": "#334155"}},
        ).to_edge(DOWN, buff=0.5)

        curve = axes.plot(lambda x: 0.45 * x**2 + 0.45 * np.sin(1.4 * x) + 1.1, color="#00F0FF")
        dot = Dot(axes.c2p(-2.4, 0.45 * (-2.4)**2 + 0.45 * np.sin(1.4 * -2.4) + 1.1), color="#F59E0B", radius=0.11)

        self.play(Write(title), run_time=1.0)
        self.play(FadeIn(formula, shift=UP * 0.2), run_time=1.0)
        self.play(Create(axes), Create(curve), run_time=1.5)
        self.play(FadeIn(dot), run_time=0.5)

        tracker = ValueTracker(-2.4)
        dot.add_updater(
            lambda m: m.move_to(
                axes.c2p(
                    tracker.get_value(),
                    0.45 * tracker.get_value()**2 + 0.45 * np.sin(1.4 * tracker.get_value()) + 1.1,
                )
            )
        )
        self.play(tracker.animate.set_value(-0.61), run_time=3.5, rate_func=smooth)
        self.wait(1.0)
'''


def render_manim_video(
    lesson_id: str,
    title: str,
    equation: str,
    out_mp4: Path,
    audio_wav: Path | None = None,
    quality: str = "ql",
) -> Path:
    """Render dark-obsidian (#0B0F19) Manim visual and optionally mux Sherpa-ONNX audio."""
    if shutil.which("manim") is None:
        raise RuntimeError("Manim CLI not found. Install with: pip install manim")

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        scene_file = tmp_dir / "scene.py"
        scene_file.write_text(
            MANIM_SCENE_TEMPLATE.format(title=title, equation=equation),
            encoding="utf-8",
        )

        cmd = [
            "manim",
            f"-{quality}",
            "--media_dir",
            str(tmp_dir / "media"),
            str(scene_file),
            "IntuitionScene",
        ]
        subprocess.run(cmd, check=True)

        rendered = list((tmp_dir / "media" / "videos").rglob("IntuitionScene.mp4"))
        if not rendered:
            raise FileNotFoundError("Manim completed but IntuitionScene.mp4 was not found.")

        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        raw_mp4 = rendered[0]

        if audio_wav and audio_wav.exists() and shutil.which("ffmpeg"):
            mux_cmd = [
                "ffmpeg",
                "-y",
                "-i",
                str(raw_mp4),
                "-i",
                str(audio_wav),
                "-c:v",
                "copy",
                "-c:a",
                "aac",
                "-shortest",
                str(out_mp4),
            ]
            subprocess.run(mux_cmd, check=True)
            print(f"[video] Saved Manim + Sherpa-ONNX MP4 -> {out_mp4}")
        else:
            shutil.copy2(raw_mp4, out_mp4)
            print(f"[video] Saved Manim MP4 -> {out_mp4}")

    return out_mp4


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate Sherpa-ONNX narration & Manim visuals for ML Intuition Studio"
    )
    parser.add_argument(
        "--lesson",
        required=True,
        help="Lesson ID (e.g. gradient-descent, bias-variance, attention-transformers)",
    )
    parser.add_argument(
        "--script-json",
        type=Path,
        default=None,
        help="Optional custom JSON file with {title, equation, narration}",
    )
    parser.add_argument(
        "--model-type",
        choices=["kokoro", "piper"],
        default="kokoro",
        help="Local Sherpa-ONNX voice architecture",
    )
    parser.add_argument(
        "--model-dir",
        type=Path,
        default=STUDIO_ROOT / "models" / "kokoro-en-v0_19",
        help="Directory containing Sherpa-ONNX voice model weights",
    )
    parser.add_argument("--speaker-id", type=int, default=0)
    parser.add_argument("--speed", type=float, default=1.0)
    parser.add_argument("--audio-only", action="store_true")
    parser.add_argument("--video-only", action="store_true")
    parser.add_argument(
        "--quality",
        choices=["ql", "qm", "qh", "qk"],
        default="qm",
        help="Manim quality flag (ql=480p, qm=720p, qh=1080p, qk=4K)",
    )
    args = parser.parse_args()

    if args.script_json:
        spec = json.loads(args.script_json.read_text(encoding="utf-8"))
    elif args.lesson in DEFAULT_SCRIPTS:
        spec = DEFAULT_SCRIPTS[args.lesson]
    else:
        print(f"Unknown lesson '{args.lesson}'. Pass --script-json.", file=sys.stderr)
        return 1

    out_wav = PUBLIC_AUDIO_DIR / f"{args.lesson}.wav"
    out_mp4 = PUBLIC_VIDEOS_DIR / f"{args.lesson}.mp4"

    if not args.video_only:
        synthesize_sherpa_onnx(
            text=str(spec["narration"]),
            out_wav=out_wav,
            model_type=args.model_type,
            model_dir=args.model_dir,
            speaker_id=args.speaker_id,
            speed=args.speed,
        )

    if not args.audio_only:
        render_manim_video(
            lesson_id=args.lesson,
            title=str(spec["title"]),
            equation=str(spec["equation"]),
            out_mp4=out_mp4,
            audio_wav=out_wav if out_wav.exists() else None,
            quality=args.quality,
        )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
