#!/usr/bin/env python3
"""
Generates joyful, Duolingo-inspired ML Mastery launcher icons (v3.0.0):
  - Vibrant emerald-to-teal gradient rounded background (#22C55E -> #10B981 -> #0D9488)
  - Crisp, friendly robot-owl / neural-spark face with large expressive eyes,
    warm amber beak & glowing neural spark crest (no tiny text, bold at 16px-1024px)
  - Outputs Android adaptive + legacy mipmap-* icons and multi-res Windows .ico
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ANDROID_RES = ROOT / "android" / "app" / "src" / "main" / "res"
WIN_ICO = ROOT / "windows" / "runner" / "resources" / "app_icon.ico"
ICON_ASSETS = ROOT / "assets" / "icon"

# Vibrant Duolingo-inspired v3.0.0 Palette
EMERALD_TOP = (34, 197, 94)        # #22C55E
EMERALD_MID = (16, 185, 129)       # #10B981
TEAL_BOT = (13, 148, 136)          # #0D9488
EMERALD_DEEP = (6, 95, 70, 255)    # #065F46
FACE_CREAM = (248, 250, 252, 255)  # crisp bright face plate
NAVY_EYE = (15, 23, 42, 255)       # #0F172A deep joyful pupil
SKY_BLUE = (14, 165, 233, 255)     # #0EA5E9 electric sky accent
SKY_LIGHT = (56, 189, 248, 255)    # #38BDF8 highlight
AMBER = (245, 158, 11, 255)        # #F59E0B warm beak/crest
GOLD = (251, 191, 36, 255)         # #FBBF24 bright spark
WHITE = (255, 255, 255, 255)


def lerp(a: int, b: int, t: float) -> int:
    return int(a + (b - a) * t)


def draw_emerald_teal_gradient(size: int, rounded: bool = True) -> Image.Image:
    # Fast smooth vertical/diagonal gradient using 1xsize strip resized up
    grad_strip = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = grad_strip.load()
    for y in range(size):
        ty = y / (size - 1)
        if ty < 0.5:
            t = ty * 2.0
            r = lerp(EMERALD_TOP[0], EMERALD_MID[0], t)
            g = lerp(EMERALD_TOP[1], EMERALD_MID[1], t)
            b = lerp(EMERALD_TOP[2], EMERALD_MID[2], t)
        else:
            t = (ty - 0.5) * 2.0
            r = lerp(EMERALD_MID[0], TEAL_BOT[0], t)
            g = lerp(EMERALD_MID[1], TEAL_BOT[1], t)
            b = lerp(EMERALD_MID[2], TEAL_BOT[2], t)
        for x in range(size):
            px[x, y] = (r, g, b, 255)

    # Warm joyful top-center specular highlight glow
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse(
        [size * 0.12, -size * 0.12, size * 0.88, size * 0.62],
        fill=(167, 243, 208, 105),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(radius=int(size * 0.12)))
    grad_strip = Image.alpha_composite(grad_strip, glow)

    if not rounded:
        return grad_strip

    radius = int(size * 0.23)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    out = Image.composite(grad_strip, Image.new("RGBA", (size, size), (0, 0, 0, 0)), mask)

    # Subtle glossy inner rim
    rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(rim).rounded_rectangle(
        [int(size * 0.015), int(size * 0.015), size - int(size * 0.015), size - int(size * 0.015)],
        radius=int(radius * 0.94),
        outline=(255, 255, 255, 65),
        width=max(2, int(size * 0.010)),
    )
    return Image.alpha_composite(out, rim)


def draw_joyful_mascot_face(size: int, scale: float = 1.0) -> Image.Image:
    """
    Friendly, high-contrast robot-owl / neural spark face designed to be
    instantly recognizable and joyful at every launcher size.
    """
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    cx = size * 0.5
    cy = size * 0.54
    s = size * scale

    def pt(nx: float, ny: float) -> tuple[float, float]:
        return (cx + nx * s, cy + ny * s)

    def box(nx1: float, ny1: float, nx2: float, ny2: float) -> list[float]:
        return [cx + nx1 * s, cy + ny1 * s, cx + nx2 * s, cy + ny2 * s]

    # Soft grounding drop shadow
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        box(-0.33, -0.21, 0.33, 0.31),
        radius=int(s * 0.22),
        fill=(6, 78, 59, 130),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=int(s * 0.045)))
    layer = Image.alpha_composite(layer, shadow)
    d = ImageDraw.Draw(layer)

    # Glowing neural-spark antenna on top
    d.line([pt(0.0, -0.36), pt(0.0, -0.20)], fill=EMERALD_DEEP, width=max(4, int(s * 0.040)))
    spark_glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(spark_glow).ellipse(box(-0.14, -0.49, 0.14, -0.23), fill=(254, 240, 138, 170))
    spark_glow = spark_glow.filter(ImageFilter.GaussianBlur(radius=int(s * 0.032)))
    layer = Image.alpha_composite(layer, spark_glow)
    d = ImageDraw.Draw(layer)

    # 4-point joyful golden neural spark star
    sy = -0.365
    spark = [
        pt(0.0, sy - 0.115),
        pt(0.034, sy - 0.034),
        pt(0.115, sy),
        pt(0.034, sy + 0.034),
        pt(0.0, sy + 0.115),
        pt(-0.034, sy + 0.034),
        pt(-0.115, sy),
        pt(-0.034, sy - 0.034),
    ]
    d.polygon(spark, fill=GOLD)
    d.ellipse(box(-0.032, sy - 0.032, 0.032, sy + 0.032), fill=WHITE)

    # Playful sky-blue side neural ear nodes (connected to head)
    d.rounded_rectangle(box(-0.37, -0.07, -0.27, 0.09), radius=int(s * 0.045), fill=SKY_BLUE)
    d.rounded_rectangle(box(0.27, -0.07, 0.37, 0.09), radius=int(s * 0.045), fill=SKY_BLUE)
    d.ellipse(box(-0.345, -0.015, -0.295, 0.035), fill=WHITE)
    d.ellipse(box(0.295, -0.015, 0.345, 0.035), fill=WHITE)

    # Owl ear tufts (crisp white outer crest)
    d.polygon([pt(-0.27, -0.14), pt(-0.30, -0.30), pt(-0.11, -0.22)], fill=FACE_CREAM)
    d.polygon([pt(0.27, -0.14), pt(0.30, -0.30), pt(0.11, -0.22)], fill=FACE_CREAM)
    # Inner teal ear accents
    d.polygon([pt(-0.24, -0.16), pt(-0.255, -0.255), pt(-0.145, -0.205)], fill=SKY_LIGHT)
    d.polygon([pt(0.24, -0.16), pt(0.255, -0.255), pt(0.145, -0.205)], fill=SKY_LIGHT)

    # Rounded friendly robot-owl face shell with subtle bottom bevel
    head_r = int(s * 0.21)
    d.rounded_rectangle(box(-0.315, -0.205, 0.315, 0.295), radius=head_r, fill=(203, 213, 225, 255))
    d.rounded_rectangle(box(-0.315, -0.235, 0.315, 0.255), radius=head_r, fill=FACE_CREAM)

    # Sleek navy spectacle visor framing big joyful owl eyes
    visor_r = int(s * 0.13)
    d.rounded_rectangle(box(-0.265, -0.155, 0.265, 0.105), radius=visor_r, fill=NAVY_EYE)

    # Big luminous sky-blue owl rings + friendly dark pupils + big joyful white catchlights
    d.ellipse(box(-0.215, -0.115, -0.035, 0.065), fill=SKY_LIGHT)
    d.ellipse(box(0.035, -0.115, 0.215, 0.065), fill=SKY_LIGHT)

    # Expressive pupils
    d.ellipse(box(-0.180, -0.082, -0.070, 0.028), fill=NAVY_EYE)
    d.ellipse(box(0.070, -0.082, 0.180, 0.028), fill=NAVY_EYE)

    # Big bright joyful eye sparkles
    d.ellipse(box(-0.165, -0.074, -0.115, -0.024), fill=WHITE)
    d.ellipse(box(0.085, -0.074, 0.135, -0.024), fill=WHITE)
    d.ellipse(box(-0.105, -0.005, -0.079, 0.021), fill=WHITE)
    d.ellipse(box(0.145, -0.005, 0.171, 0.021), fill=WHITE)

    # Warm amber rounded owl beak
    d.polygon([pt(-0.056, 0.052), pt(0.056, 0.052), pt(0.0, 0.138)], fill=AMBER)
    d.polygon([pt(-0.044, 0.052), pt(0.044, 0.052), pt(0.0, 0.106)], fill=GOLD)

    # Cute emerald 3-node neural smile emblem on chin
    c1, c2, c3 = pt(-0.115, 0.180), pt(0.0, 0.205), pt(0.115, 0.180)
    d.line([c1, c2], fill=(16, 185, 129, 255), width=max(4, int(s * 0.024)))
    d.line([c2, c3], fill=(16, 185, 129, 255), width=max(4, int(s * 0.024)))
    nr = s * 0.028
    for nx, ny in [c1, c2, c3]:
        d.ellipse([nx - nr, ny - nr, nx + nr, ny + nr], fill=(16, 185, 129, 255))

    return layer


def build_master_icons() -> tuple[Image.Image, Image.Image]:
    hi = 1024  # crisp 1024px supersampled for fast high quality generation
    bg_rounded = draw_emerald_teal_gradient(hi, rounded=True)
    emblem_full = draw_joyful_mascot_face(hi, scale=0.95)
    full_master = Image.alpha_composite(bg_rounded, emblem_full)

    # Adaptive icon foreground centered in safe 68% inner zone
    emblem_adaptive = draw_joyful_mascot_face(hi, scale=0.68)
    return full_master, emblem_adaptive


def main() -> None:
    ICON_ASSETS.mkdir(parents=True, exist_ok=True)
    full_master, adaptive_fg = build_master_icons()
    full_master.save(ICON_ASSETS / "app_icon.png")
    adaptive_fg.save(ICON_ASSETS / "app_icon_foreground.png")

    legacy_sizes = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    for folder, px in legacy_sizes.items():
        out_dir = ANDROID_RES / folder
        out_dir.mkdir(parents=True, exist_ok=True)
        full_master.resize((px, px), Image.Resampling.LANCZOS).save(out_dir / "ic_launcher.png")

    adaptive_sizes = {
        "mipmap-mdpi": 108,
        "mipmap-hdpi": 162,
        "mipmap-xhdpi": 216,
        "mipmap-xxhdpi": 324,
        "mipmap-xxxhdpi": 432,
    }
    for folder, px in adaptive_sizes.items():
        out_dir = ANDROID_RES / folder
        out_dir.mkdir(parents=True, exist_ok=True)
        adaptive_fg.resize((px, px), Image.Resampling.LANCZOS).save(out_dir / "ic_launcher_foreground.png")

    anydpi = ANDROID_RES / "mipmap-anydpi-v26"
    anydpi.mkdir(parents=True, exist_ok=True)
    (anydpi / "ic_launcher.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@color/ic_launcher_background"/>\n'
        '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
        '</adaptive-icon>\n',
        encoding="utf-8",
    )
    values_dir = ANDROID_RES / "values"
    values_dir.mkdir(parents=True, exist_ok=True)
    (values_dir / "colors.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<resources>\n'
        '    <color name="ic_launcher_background">#10B981</color>\n'
        '</resources>\n',
        encoding="utf-8",
    )

    WIN_ICO.parent.mkdir(parents=True, exist_ok=True)
    full_master.save(
        WIN_ICO,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"Generated joyful emerald-to-teal v3.0.0 icons & Windows ICO ({WIN_ICO.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
