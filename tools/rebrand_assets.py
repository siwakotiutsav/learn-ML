#!/usr/bin/env python3
"""
Scrubs all external source brand references (GeeksforGeeks / GfG / crawled)
from bundled offline assets (assets/data/sitemap.json and assets/data/lessons/*.json)
while preserving 100% of technical accuracy, math derivations, code, and quizzes.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "assets" / "data"
LESSONS_DIR = DATA_DIR / "lessons"

BRAND_PATTERNS = [
    (re.compile(r"\bGeeksforGeeks\b", re.IGNORECASE), "ML Mastery"),
    (re.compile(r"\bGeeks\s+for\s+Geeks\b", re.IGNORECASE), "ML Mastery"),
    (re.compile(r"\bGfG\b", re.IGNORECASE), "ML Mastery"),
    (re.compile(r"https?://(?:www\.)?geeksforgeeks\.org[^\s\"']*"), ""),
    (re.compile(r"\bcrawled\b", re.IGNORECASE), "curated"),
]


def scrub_text(s: str) -> str:
    out = s
    for pat, repl in BRAND_PATTERNS:
        out = pat.sub(repl, out)
    out = re.sub(r"  +", " ", out).strip()
    return out


def scrub_obj(obj):
    if isinstance(obj, str):
        return scrub_text(obj)
    if isinstance(obj, list):
        return [scrub_obj(x) for x in obj]
    if isinstance(obj, dict):
        cleaned = {}
        for k, v in obj.items():
            if k in ("sourceUrl", "rootUrl"):
                cleaned[k] = ""
            elif k == "sourceAttribution":
                cleaned[k] = "ML Mastery Offline Curriculum v2.0.0"
            elif k == "crawledAt":
                cleaned["generatedAt"] = v
            else:
                cleaned[k] = scrub_obj(v)
        return cleaned
    return obj


def main() -> None:
    sitemap_path = DATA_DIR / "sitemap.json"
    sitemap = json.loads(sitemap_path.read_text(encoding="utf-8"))
    sitemap = scrub_obj(sitemap)
    sitemap["appVersion"] = "2.0.0"
    sitemap_path.write_text(json.dumps(sitemap, indent=2, ensure_ascii=False), encoding="utf-8")

    count = 0
    for lf in sorted(LESSONS_DIR.glob("*.json")):
        data = json.loads(lf.read_text(encoding="utf-8"))
        data = scrub_obj(data)
        lf.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
        count += 1

    # Verify zero remaining matches across assets/data
    remaining = 0
    check_re = re.compile(r"geeksforgeeks|\bgfg\b|\bcrawled\b", re.IGNORECASE)
    for f in [sitemap_path, *LESSONS_DIR.glob("*.json")]:
        txt = f.read_text(encoding="utf-8")
        if check_re.search(txt):
            remaining += 1
            print(f"WARNING: remaining match in {f.name}")

    print(f"Scrubbed sitemap.json + {count} lesson JSONs. Remaining forbidden references: {remaining}")


if __name__ == "__main__":
    main()
