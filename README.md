# ML Mastery (`v2.1.0`)

Learn Machine Learning like learning a brand-new language — fun, bite-sized, interactive, and **100% offline-first** on **Android (phones & tablets)** and **Windows (ARM64 & x64)**.

---

## Direct Downloads (`v2.1.0`)

Download the latest installers directly right here:

| Platform | Package | Direct Download | Checksums |
| :--- | :--- | :--- | :--- |
| **Android** | Universal APK (Phones & Tablets — Recommended) | [Download `ml-mastery-android-universal.apk`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-android-universal.apk) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/SHA256SUMS.txt) |
| **Windows ARM64** | Portable Desktop ZIP (Snapdragon / Surface ARM) | [Download `ml-mastery-windows-arm64.zip`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-windows-arm64.zip) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/SHA256SUMS.txt) |
| **Windows x64** | Portable Desktop ZIP (Intel / AMD 64-bit) | [Download `ml-mastery-windows-x64.zip`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-windows-x64.zip) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/SHA256SUMS.txt) |

> **Quick Install:** On Android, tap the `.apk` to install. On Windows, extract the `.zip` and launch `ml_mastery.exe`. Move progress offline across your Windows PC, Android tablet, and Android phone anytime via **Settings → Export / Import Progress (`.json`)** with SHA-256 verification.

---

## What's New in `v2.1.0`

- **True Duolingo-Style "Teach Inside the Quiz" Flow:** Every lesson teaches ML like a new language — one bite-sized **Micro-Teach Card** (plain-English intuition, LaTeX formula, or tiny Python snippet) immediately followed by a playful check (True/False, Match Pairs, Fill-in-the-Blank, Tap-to-Build), finishing with a **Final Mini-Quiz** tying it all together. Includes a **"Skip Teach"** toggle and a **"Cheat Sheet"** book icon in the top bar to peek anytime without losing progress.
- **Redesigned Neural-Spark App Logo & Animated `MLMascot`:** High-contrast dark navy (`#0F172A`) launcher icon combining an emerald-green (`#10B981`) & electric-blue (`#38BDF8`) robot/brain-spark emblem with connected neural nodes (Android adaptive icons + multi-resolution Windows `.ico`), plus our animated companion **Byte** with 4 reactive moods (`idle`, `happy`, `encouraging`, `celebrating`).
- **Manual "Check for Updates" in Settings:** Check GitHub Releases (`siwakotiutsav/learn-ML`) only when you manually tap **Check for Updates** — with optional local GitHub PAT support for private repos, download progress bar, Android APK installer launch, and Windows ZIP download. Zero automatic background network calls.

---

## Core Offline Engine & Privacy Guarantee

- **Zero accounts, zero login, zero ads, zero Firebase, zero cloud sync, zero automatic background internet calls.**
- **13 Unlocked ML Units (169 Offline Lessons):** Winding skill-tree path with colorful unit banners, pulsing `START` node, gold crowned mastered nodes, deep offline **Guidebooks** (LaTeX via `flutter_math_fork` + dual From-Scratch NumPy & Scikit-Learn examples), and collapsible SQLite **Per-Lesson Scratchpads**.
- **Adaptive Learning Core:** SM-2 Spaced Repetition (`Again / Hard / Good / Easy`), dynamic 0–100% mastery with forgetting decay, synthesized offline `.wav` sound effects, and an auto-populated **26-Algorithm Comparison Matrix**.
- **Local SQLite + SHA-256 Backups:** Persisted locally via `sqflite` (Android) and `sqflite_common_ffi` + native `sqlite3` (Windows x64 & ARM64).
