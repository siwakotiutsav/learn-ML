#!/usr/bin/env python3
"""
Generates modern, high-contrast ML Mastery launcher icons for Android & Windows:
  - Rounded dark navy/slate background (#0F172A) with subtle depth glow
  - Bold vibrant emerald-green (#10B981) and electric-blue (#38BDF8) geometric
    emblem combining a friendly robot/brain spark and connected neural nodes
  - Crisp at 16px Windows taskbar up to 1024px high-DPI (2x supersampled)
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
BG_NAVY = (15, 23, 42, 255)         # #0F172A dark slate/navy
BG_DEEP = (9, 14, 28, 255)          # #090E1C deep edge
EMERALD = (16, 185, 129, 255)       # #10B981 vibrant emerald
EMERALD_DARK = (5, 150, 105, 255)   # #059669 3D shadow lip
EMERALD_SOFT = (52, 211, 153, 255)  # #34D399 highlight
BLUE = (56, 189, 248, 255)          # #38BDF8 electric blue
BLUE_DEEP = (14, 165, 233, 255)     # #0EA5E9 sky blue
VISOR = (11, 17, 33, 255)           # #0B1121 dark glass visor
AMBER = (251, 191, 36, 255)         # #FBBF24 warm brain spark
AMBER_DEEP = (245, 158, 11, 255)    # #F59E0B
WHITE = (255, 255, 255, 255)


def draw_background(size: int, rounded: bool = True) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    radius = int(size * 0.225) if rounded else 0

    if rounded:
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=BG_DEEP)
    else:
        d.rectangle([0, 0, size - 1, size - 1], fill=BG_DEEP)

    # Rich radial slate/emerald/electric-blue ambient glow
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = size * 0.5, size * 0.50
    gd.ellipse([cx - size * 0.44, cy - size * 0.44, cx + size * 0.44, cy + size * 0.44], fill=BG_NAVY)
    gd.ellipse([cx - size * 0.34, cy - size * 0.30, cx + size * 0.14, cy + size * 0.22], fill=(16, 185, 129, 75))
    gd.ellipse([cx - size * 0.12, cy - size * 0.26, cx + size * 0.36, cy + size * 0.26], fill=(56, 189, 248, 85))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=int(size * 0.11)))

    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
        img = Image.composite(Image.alpha_composite(img, glow), Image.new("RGBA", (size, size), (0, 0, 0, 0)), mask)
        rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        ImageDraw.Draw(rim).rounded_rectangle(
            [int(size * 0.016), int(size * 0.016), size - int(size * 0.016), size - int(size * 0.016)],
            radius=int(radius * 0.94),
            outline=(56, 189, 248, 72),
            width=max(2, int(size * 0.010)),
        )
        img = Image.alpha_composite(img, rim)
    else:
        img = Image.alpha_composite(img, glow)
    return img


def draw_spark_emblem(size: int, scale: float = 1.0) -> Image.Image:
    """
    Friendly geometric robot-head + brain-spark crest + connected neural nodes
    in vibrant emerald green (#10B981) and electric blue (#38BDF8).
    """
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    cx = size * 0.5
    cy = size * 0.53
    s = size * scale

    def pt(nx: float, ny: float) -> tuple[float, float]:
        return (cx + nx * s, cy + ny * s)

    def box(nx1: float, ny1: float, nx2: float, ny2: float) -> list[float]:
        return [cx + nx1 * s, cy + ny1 * s, cx + nx2 * s, cy + ny2 * s]

    # Ambient drop shadow
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        box(-0.29, -0.20, 0.29, 0.30),
        radius=int(s * 0.17),
        fill=(0, 0, 0, 140),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=int(s * 0.045)))
    layer = Image.alpha_composite(layer, shadow)
    d = ImageDraw.Draw(layer)

    # Outer connected neural constellation orbiting the robot/brain head (crisp & bold)
    outer_nodes = [
        (-0.34, -0.23, BLUE),
        (0.34, -0.23, EMERALD_SOFT),
        (-0.37, 0.14, EMERALD_SOFT),
        (0.37, 0.14, BLUE),
    ]
    edge_w = max(3, int(s * 0.024))
    # Subtle neural lines connecting outer nodes into the robot head
    for nx, ny, col in outer_nodes:
        d.line([pt(nx, ny), pt(nx * 0.55, ny * 0.55)], fill=(56, 189, 248, 175), width=edge_w)
    # Connect top-left to bottom-left and top-right to bottom-right for network silhouette
    d.line([pt(-0.34, -0.23), pt(-0.37, 0.14)], fill=(16, 185, 129, 130), width=max(2, int(s * 0.018)))
    d.line([pt(0.34, -0.23), pt(0.37, 0.14)], fill=(56, 189, 248, 130), width=max(2, int(s * 0.018)))

    # Glowing neural nodes
    node_glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ng = ImageDraw.Draw(node_glow)
    for nx, ny, col in outer_nodes:
        ng.ellipse(box(nx - 0.075, ny - 0.075, nx + 0.075, ny + 0.075), fill=(col[0], col[1], col[2], 145))
    node_glow = node_glow.filter(ImageFilter.GaussianBlur(radius=int(s * 0.022)))
    layer = Image.alpha_composite(layer, node_glow)
    d = ImageDraw.Draw(layer)
    for nx, ny, col in outer_nodes:
        d.ellipse(box(nx - 0.052, ny - 0.052, nx + 0.052, ny + 0.052), fill=col)
        d.ellipse(box(nx - 0.022, ny - 0.022, nx + 0.022, ny + 0.022), fill=WHITE)

    # Top Brain-Spark Antenna (4-point diamond neural spark star + glowing stem)
    d.line([pt(0.0, -0.34), pt(0.0, -0.20)], fill=EMERALD_DARK, width=max(4, int(s * 0.036)))
    spark_glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(spark_glow).ellipse(box(-0.12, -0.47, 0.12, -0.23), fill=(251, 191, 36, 155))
    spark_glow = spark_glow.filter(ImageFilter.GaussianBlur(radius=int(s * 0.03)))
    layer = Image.alpha_composite(layer, spark_glow)
    d = ImageDraw.Draw(layer)

    # 4-point radiant brain spark star
    sy = -0.36
    spark_pts = [
        pt(0.0, sy - 0.105),
        pt(0.030, sy - 0.030),
        pt(0.105, sy),
        pt(0.030, sy + 0.030),
        pt(0.0, sy + 0.105),
        pt(-0.030, sy + 0.030),
        pt(-0.105, sy),
        pt(-0.030, sy - 0.030),
    ]
    d.polygon(spark_pts, fill=AMBER)
    d.ellipse(box(-0.028, sy - 0.028, 0.028, sy + 0.028), fill=WHITE)

    # Friendly Robot-Owl Head Body (3D Emerald shell with electric-blue ear pods)
    # Side ear pods
    d.rounded_rectangle(box(-0.315, -0.075, -0.235, 0.085), radius=int(s * 0.035), fill=BLUE_DEEP)
    d.rounded_rectangle(box(0.235, -0.075, 0.315, 0.085), radius=int(s * 0.035), fill=BLUE_DEEP)

    # Subtle owl-bot ear tufts
    d.polygon([pt(-0.22, -0.14), pt(-0.245, -0.275), pt(-0.095, -0.205)], fill=EMERALD)
    d.polygon([pt(0.22, -0.14), pt(0.245, -0.275), pt(0.095, -0.205)], fill=EMERALD)

    # Rounded head with 3D lower bevel
    head_r = int(s * 0.17)
    d.rounded_rectangle(box(-0.265, -0.195, 0.265, 0.295), radius=head_r, fill=EMERALD_DARK)
    d.rounded_rectangle(box(-0.265, -0.225, 0.265, 0.255), radius=head_r, fill=EMERALD)

    # Sleek Dark Visor housing bright electric-blue eyes
    visor_r = int(s * 0.105)
    d.rounded_rectangle(box(-0.215, -0.135, 0.215, 0.095), radius=visor_r, fill=VISOR)
    visor_rim = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(visor_rim).rounded_rectangle(
        box(-0.215, -0.135, 0.215, 0.095),
        radius=visor_r,
        outline=(56, 189, 248, 165),
        width=max(2, int(s * 0.015)),
    )
    layer = Image.alpha_composite(layer, visor_rim)

    # Eye glow
    eye_glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    eg = ImageDraw.Draw(eye_glow)
    eg.ellipse(box(-0.165, -0.095, -0.025, 0.045), fill=(56, 189, 248, 180))
    eg.ellipse(box(0.025, -0.095, 0.165, 0.045), fill=(56, 189, 248, 180))
    eye_glow = eye_glow.filter(ImageFilter.GaussianBlur(radius=int(s * 0.024)))
    layer = Image.alpha_composite(layer, eye_glow)
    d = ImageDraw.Draw(layer)

    # Friendly large electric-blue eyes + bright highlights
    d.ellipse(box(-0.150, -0.082, -0.040, 0.028), fill=BLUE)
    d.ellipse(box(0.040, -0.082, 0.150, 0.028), fill=BLUE)
    d.ellipse(box(-0.130, -0.068, -0.092, -0.030), fill=WHITE)
    d.ellipse(box(0.060, -0.068, 0.098, -0.030), fill=WHITE)

    # Friendly warm golden smile/beak + chest neural triad
    d.polygon([pt(-0.040, 0.048), pt(0.040, 0.048), pt(0.0, 0.106)], fill=AMBER)

    # Crisp 3-node connected neural spark on chin/chest
    c1, c2, c3 = pt(-0.105, 0.175), pt(0.0, 0.145), pt(0.105, 0.175)
    d.line([c1, c2], fill=WHITE, width=max(3, int(s * 0.018)))
    d.line([c2, c3], fill=WHITE, width=max(3, int(s * 0.018)))
    d.line([c1, c3], fill=(209, 250, 229, 190), width=max(2, int(s * 0.013)))
    nr = s * 0.027
    for nx, ny in [c1, c2, c3]:
        d.ellipse([nx - nr, ny - nr, nx + nr, ny + nr], fill=WHITE)

    return layer


def build_master_icons() -> tuple[Image.Image, Image.Image]:
    hi = 2048
    bg_rounded = draw_background(hi, rounded=True)
    emblem_full = draw_spark_emblem(hi, scale=0.96)
    full_master = Image.alpha_composite(bg_rounded, emblem_full).resize(
        (1024, 1024), Image.Resampling.LANCZOS
    )
    emblem_adaptive = draw_spark_emblem(hi, scale=0.68).resize(
        (1024, 1024), Image.Resampling.LANCZOS
    )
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
        '    <color name="ic_launcher_background">#0F172A</color>\n'
        '</resources>\n',
        encoding="utf-8",
    )

    WIN_ICO.parent.mkdir(parents=True, exist_ok=True)
    full_master.save(
        WIN_ICO,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    print(f"Generated redesigned ML Mastery icons & Windows ICO ({WIN_ICO.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
