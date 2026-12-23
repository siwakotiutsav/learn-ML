# ML Mastery (`v3.0.0`)

Learn Machine Learning like learning a brand-new language — warm, playful, tactile, and **100% offline-first** on **Android (phones & tablets)** and **Windows (ARM64 & x64)**.

---

## Direct Downloads (`v3.0.0`)

Public compiled releases are published directly to [`siwakotiutsav/ml-mastery-releases`](https://github.com/siwakotiutsav/ml-mastery-releases/releases/latest) (zero tokens required; this source repository remains 100% private):

| Platform | Package | Direct Download | Checksums |
| :--- | :--- | :--- | :--- |
| **Android** | Universal APK (Phones & Tablets — Recommended) | [Download `ml-mastery-android-universal.apk`](https://github.com/siwakotiutsav/ml-mastery-releases/releases/latest/download/ml-mastery-android-universal.apk) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/ml-mastery-releases/releases/latest/download/SHA256SUMS.txt) |
| **Windows ARM64** | Portable Desktop ZIP (Snapdragon / Surface ARM) | [Download `ml-mastery-windows-arm64.zip`](https://github.com/siwakotiutsav/ml-mastery-releases/releases/latest/download/ml-mastery-windows-arm64.zip) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/ml-mastery-releases/releases/latest/download/SHA256SUMS.txt) |
| **Windows x64** | Portable Desktop ZIP (Intel / AMD 64-bit) | [Download `ml-mastery-windows-x64.zip`](https://github.com/siwakotiutsav/ml-mastery-releases/releases/latest/download/ml-mastery-windows-x64.zip) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/ml-mastery-releases/releases/latest/download/SHA256SUMS.txt) |

> **Quick Install:** On Android, tap the `.apk` to install. On Windows, extract the `.zip` and launch `ml_mastery.exe`. Move progress offline across your Windows PC, Android tablet, and Android phone anytime via **Settings → Export / Import Progress (`.json`)** with SHA-256 verification.

---

## What's New in `v3.0.0`

- **Warm Duolingo-Style Theme, Typography & Game-Map Skill Tree:** Vibrant Emerald Green (`#22C55E` with `#16A34A` 3D depth), playful unit color cycle (`Sky Blue`, `Purple`, `Amber`, `Teal`), Coral Red feedback (`#EF4444`), deep-navy dark mode & crisp light mode, 3D raised buttons, **"Continue where you left off"** banner, and **"Practice Weak Concepts"** quick-drill pill.
- **Joyful Emerald-Teal App Icon & Animated `MLMascot`:** Friendly robot-owl / neural spark emblem on a vibrant emerald-to-teal gradient across all Android launcher icons (`mipmap-*` + adaptive icons) and Windows `.ico`, paired with our animated companion **Byte** featuring 4 reactive moods (`idle`, `happy`, `encouraging`, `celebrating`).
- **Teach-Inside-the-Quiz + Mistake Review Loop:** Bite-sized Micro-Teach speech bubbles interleaved with immediate playful checks (Tap-to-Build, Fill-in-the-Blank, Match Pairs, True/False) and a Final Mini-Quiz. Any missed question is automatically re-queued at the end of the lesson so you finish with 100% understanding!
- **Mid-Lesson Progress Checkpointing (SQLite):** Every step is saved immediately to SQLite (and on app backgrounding). Re-opening an in-progress lesson resumes right where you left off (`"Resumed at Step X of Y"`), with a `"Restart Lesson"` menu option and automatic scroll back to your active unit.
- **Zero-Token In-App Updater:** Check for updates anonymously against public `siwakotiutsav/ml-mastery-releases` (manual by default, with an optional "Check on launch when online" toggle) — live download progress bar, Android APK installer launch, and Windows ZIP download with zero tokens stored inside the app.

---

## Core Offline Engine & Privacy Guarantee

- **Zero accounts, zero login, zero ads, zero hearts/lives limits, zero paywalls, zero Firebase, zero cloud sync.**
- **13 Unlocked ML Units (169 Offline Lessons):** Deep offline **Guidebooks** (LaTeX via `flutter_math_fork` + dual From-Scratch NumPy & Scikit-Learn examples), collapsible SQLite **Per-Lesson Scratchpads**, and a **Cheat Sheet** button mid-lesson.
- **Adaptive Learning Core:** SM-2 Spaced Repetition (`Again / Hard / Good / Easy`), dynamic 0–100% mastery with forgetting decay, synthesized offline `.wav` sound effects, haptics, and an auto-populated **26-Algorithm Comparison Matrix**.
- **Local SQLite + SHA-256 Backups:** Persisted locally via `sqflite` (Android) and `sqflite_common_ffi` + native `sqlite3` (Windows x64 & ARM64).
