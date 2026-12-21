$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "=== Step 1: Polite Recursive GeeksforGeeks Crawl (2-3 levels) ===" -ForegroundColor Cyan
uv run --with requests --with beautifulsoup4 python tools/scraper/crawl_gfg.py

Write-Host "=== Step 2: Digitize All Leaf Lessons into Offline JSON Assets ===" -ForegroundColor Cyan
uv run python tools/scraper/digitize_lessons.py
