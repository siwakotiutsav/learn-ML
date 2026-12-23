#!/usr/bin/env python3
"""
Generates modern, Duolingo-inspired ML Mastery launcher icons for:
  - Android adaptive icons (mipmap-anydpi-v26 + foreground layers + background color)
  - Android legacy mipmap-* launcher icons (mdpi -> xxxhdpi)
  - Windows multi-size .ico (16, 24, 32, 48, 64, 128, 256 px)

Renders at 2048x2048 (2x supersampled) with crisp anti-aliasing using Pillow.
"""

from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ANDROID_RES = ROOT / "android" / "app" / "src" / "main" / "res"
WIN_ICO = ROOT / "windows" / "runner" / "resources" / "app_icon.ico"
ICON_ASSETS = ROOT / "assets" / "icon"

# Brand palette
BG_DARK = (11, 18, 34, 255)         # #0B1222 deep slate/navy
BG_MID = (19, 32, 59, 255)          # #13203B navy
EMERALD = (16, 185, 129, 255)       # #10B981 vibrant emerald
EMERALD_DARK = (5, 150, 105, 255)   # #059669 3D depth
EMERALD_LIGHT = (52, 211, 153, 255) # #34D399 rim highlight
BLUE = (56, 189, 248, 255)          # #38BDF8 electric blue
BLUE_GLOW = (56, 189, 248, 95)
EMERALD_GLOW = (16, 185, 129, 85)
VISOR = (11, 16, 32, 255)           # #0B1020 obsidian visor
GOLD = (251, 191, 36, 255)          # #FBBF24 neural node / beak
GOLD_DEEP = (245, 158, 11, 255)     # #F59E0B
WHITE = (255, 255, 255, 255)


def draw_background(size: int, rounded: bool = True) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded dark navy base
    radius = int(size * 0.225) if rounded else 0
    if rounded:
        draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=BG_DARK)
    else:
        draw.rectangle([0, 0, size - 1, size - 1], fill=BG_DARK)

    # Subtle radial navy/emerald/blue glow aura in center
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = size * 0.5, size * 0.52
    gd.ellipse(
        [cx - size * 0.38, cy - size * 0.36, cx + size * 0.38, cy + size * 0.36],
        fill=(18, 42, 74, 210),
    )
    gd.ellipse(
        [cx - size * 0.28, cy - size * 0.30, cx + size * 0.16, cy + size * 0.18],
        fill=EMERALD_GLOW,
    )
    gd.ellipse(
        [cx - size * 0.10, cy - size * 0.24, cx + size * 0.30, cy + size * 0.24],
        fill=BLUE_GLOW,
    )
    glow = glow.filter(ImageFilter.GaussianBlur(radius=int(size * 0.11)))

    # Mask glow to rounded shape if needed
    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
        img = Image.composite(Image.alpha_composite(img, glow), Image.new("RGBA", (size, size), (0, 0, 0, 0)), mask)
    else:
        img = Image.alpha_composite(img, glow)

    # Crisp subtle glass rim highlight via proper alpha compositing
    if rounded:
        rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        ImageDraw.Draw(rim).rounded_rectangle(
            [int(size * 0.016), int(size * 0.016), size - int(size * 0.016), size - int(size * 0.016)],
            radius=int(radius * 0.94),
            outline=(56, 189, 248, 70),
            width=max(2, int(size * 0.010)),
        )
        img = Image.alpha_composite(img, rim)
    return img


def draw_mascot_emblem(size: int, scale: float = 1.0) -> Image.Image:
    """Draws the stylized geometric ML Owl-Bot + Neural Node emblem on transparent canvas."""
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    cx = size * 0.5
    cy = size * 0.52
    s = size * scale

    def pt(nx: float, ny: float) -> tuple[float, float]:
        return (cx + nx * s, cy + ny * s)

    def box(nx1: float, ny1: float, nx2: float, ny2: float) -> list[float]:
        return [cx + nx1 * s, cy + ny1 * s, cx + nx2 * s, cy + ny2 * s]

    # Soft drop shadow beneath emblem for depth
    shadow_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow_layer)
    sd.rounded_rectangle(box(-0.27, -0.22, 0.27, 0.34), radius=int(s * 0.21), fill=(0, 0, 0, 125))
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(radius=int(s * 0.045)))
    layer = Image.alpha_composite(layer, shadow_layer)
    d = ImageDraw.Draw(layer)

    # Neural Antenna stem + glowing gold node on top
    stem_w = max(4, int(s * 0.036))
    d.line([pt(0.0, -0.35), pt(0.0, -0.22)], fill=EMERALD_DARK, width=stem_w)
    # Soft glow behind antenna orb
    ant_glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(ant_glow).ellipse(box(-0.085, -0.455, 0.085, -0.285), fill=(251, 191, 36, 140))
    ant_glow = ant_glow.filter(ImageFilter.GaussianBlur(radius=int(s * 0.025)))
    layer = Image.alpha_composite(layer, ant_glow)
    d = ImageDraw.Draw(layer)
    d.ellipse(box(-0.056, -0.426, 0.056, -0.314), fill=GOLD)
    d.ellipse(box(-0.026, -0.404, 0.006, -0.372), fill=WHITE)

    # Geometric Wings (electric blue + emerald blend for crisp silhouette)
    d.ellipse(box(-0.345, -0.05, -0.18, 0.24), fill=EMERALD_DARK)
    d.ellipse(box(0.18, -0.05, 0.345, 0.24), fill=EMERALD_DARK)
    d.ellipse(box(-0.325, -0.04, -0.205, 0.19), fill=(14, 165, 233, 255))
    d.ellipse(box(0.205, -0.04, 0.325, 0.19), fill=(14, 165, 233, 255))

    # Owl Ear Tufts (clean geometric triangles with rounded join)
    d.polygon([pt(-0.23, -0.15), pt(-0.26, -0.31), pt(-0.10, -0.22)], fill=EMERALD)
    d.polygon([pt(0.23, -0.15), pt(0.26, -0.31), pt(0.10, -0.22)], fill=EMERALD)

    # Main 3D Torso (darker bottom lip + emerald body)
    body_r = int(s * 0.21)
    d.rounded_rectangle(box(-0.265, -0.215, 0.265, 0.315), radius=body_r, fill=EMERALD_DARK)
    d.rounded_rectangle(box(-0.265, -0.245, 0.265, 0.275), radius=body_r, fill=EMERALD)

    # Obsidian Face Visor
    visor_r = int(s * 0.115)
    d.rounded_rectangle(box(-0.215, -0.145, 0.215, 0.085), radius=visor_r, fill=VISOR)
    d.rounded_rectangle(
        box(-0.215, -0.145, 0.215, 0.085),
        radius=visor_r,
        outline=(56, 189, 248, 120),
        width=max(2, int(s * 0.012)),
    )

    # Luminous Electric-Blue Eyes with soft outer glow + crisp white sparkle
    eye_glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    eg = ImageDraw.Draw(eye_glow)
    eg.ellipse(box(-0.165, -0.105, -0.025, 0.035), fill=(56, 189, 248, 165))
    eg.ellipse(box(0.025, -0.105, 0.165, 0.035), fill=(56, 189, 248, 165))
    eye_glow = eye_glow.filter(ImageFilter.GaussianBlur(radius=int(s * 0.022)))
    layer = Image.alpha_composite(layer, eye_glow)
    d = ImageDraw.Draw(layer)

    # Eye irises
    d.ellipse(box(-0.152, -0.092, -0.038, 0.022), fill=BLUE)
    d.ellipse(box(0.038, -0.092, 0.152, 0.022), fill=BLUE)
    # Bright white highlights
    d.ellipse(box(-0.130, -0.078, -0.090, -0.038), fill=WHITE)
    d.ellipse(box(0.060, -0.078, 0.100, -0.038), fill=WHITE)
    d.ellipse(box(-0.078, -0.015, -0.056, 0.007), fill=(224, 242, 254, 220))
    d.ellipse(box(0.112, -0.015, 0.134, 0.007), fill=(224, 242, 254, 220))

    # Golden Geometric Owl Beak
    d.polygon([pt(-0.045, 0.042), pt(0.045, 0.042), pt(0.0, 0.118)], fill=GOLD_DEEP)
    d.polygon([pt(-0.040, 0.042), pt(0.040, 0.042), pt(0.0, 0.098)], fill=GOLD)

    # Neural Network Mini-Graph on Chest (3 connected nodes symbolizing ML!)
    n_left = pt(-0.095, 0.185)
    n_mid = pt(0.0, 0.152)
    n_right = pt(0.095, 0.185)
    n_bot = pt(0.0, 0.222)
    line_w = max(2, int(s * 0.016))
    for a, b in [(n_left, n_mid), (n_mid, n_right), (n_left, n_bot), (n_right, n_bot)]:
        d.line([a, b], fill=(209, 250, 229, 210), width=line_w)
    node_r = s * 0.024
    for nx, ny in [n_left, n_mid, n_right, n_bot]:
        d.ellipse([nx - node_r, ny - node_r, nx + node_r, ny + node_r], fill=WHITE)

    # Feet
    foot_r = int(s * 0.028)
    d.rounded_rectangle(box(-0.155, 0.285, -0.045, 0.355), radius=foot_r, fill=GOLD_DEEP)
    d.rounded_rectangle(box(0.045, 0.285, 0.155, 0.355), radius=foot_r, fill=GOLD_DEEP)

    return layer


def build_master_icons() -> tuple[Image.Image, Image.Image]:
    # 2x supersampled 2048 -> 1024 for buttery smooth anti-aliased edges
    hi = 2048
    bg_rounded = draw_background(hi, rounded=True)
    emblem_full = draw_mascot_emblem(hi, scale=0.92)
    full_master = Image.alpha_composite(bg_rounded, emblem_full).resize((1024, 1024), Image.Resampling.LANCZOS)

    # Adaptive icon foreground (safe inner 66% circle so Android masks never crop antenna/ears)
    emblem_adaptive = draw_mascot_emblem(hi, scale=0.66).resize((1024, 1024), Image.Resampling.LANCZOS)
    return full_master, emblem_adaptive


def main() -> None:
    ICON_ASSETS.mkdir(parents=True, exist_ok=True)
    full_master, adaptive_fg = build_master_icons()

    full_master.save(ICON_ASSETS / "app_icon.png")
    adaptive_fg.save(ICON_ASSETS / "app_icon_foreground.png")
    print("Saved 1024x1024 master icons in assets/icon/")

    # 1. Android Legacy Mipmap Icons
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
        resized = full_master.resize((px, px), Image.Resampling.LANCZOS)
        resized.save(out_dir / "ic_launcher.png")

    # 2. Android Adaptive Icon Foreground Layers (108dp base)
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
        resized = adaptive_fg.resize((px, px), Image.Resampling.LANCZOS)
        resized.save(out_dir / "ic_launcher_foreground.png")

    # Adaptive icon XML + background color XML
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
        '    <color name="ic_launcher_background">#0F172A</color>\n'
        '</resources>\n',
        encoding="utf-8",
    )
    print("Updated Android adaptive + legacy mipmap launcher icons")

    # 3. Windows Multi-Size .ico (16 -> 256 px)
    WIN_ICO.parent.mkdir(parents=True, exist_ok=True)
    full_master.save(
        WIN_ICO,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"Generated Windows multi-res icon: {WIN_ICO} ({WIN_ICO.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
