# ML Mastery (`v2.0.1`)

A fun, gamified, **100% offline-first** Machine Learning mastery app built with **Flutter (Dart)** for **Android (phones & tablets)** and **Windows (x64 & native ARM64)**.

---

## Direct Downloads (`v2.0.1`)

Download the latest installers directly right here:

| Platform | Package | Direct Download | Checksums |
| :--- | :--- | :--- | :--- |
| **Android** | Universal APK (Phones & Tablets — Recommended) | [Download `ml-mastery-android-universal.apk`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-android-universal.apk) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/SHA256SUMS.txt) |
| **Windows ARM64** | Portable Desktop ZIP (Snapdragon / Surface ARM) | [Download `ml-mastery-windows-arm64.zip`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-windows-arm64.zip) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/SHA256SUMS.txt) |
| **Windows x64** | Portable Desktop ZIP (Intel / AMD 64-bit) | [Download `ml-mastery-windows-x64.zip`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-windows-x64.zip) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/SHA256SUMS.txt) |

> **Quick Install:** On Android, tap the `.apk` to install. On Windows, extract the `.zip` and launch `ml_mastery.exe`. Move progress offline across your Windows PC, Android tablet, and Android phone anytime via **Settings → Export / Import Progress (`.json`)** with SHA-256 verification.

---

## What's New in `v2.0.1`

- **Learn → Practice 2-Phase Lesson Flow:** Every lesson now teaches first via **3–5 swipeable, bite-sized Learn cards** (intuition, mental models, offline LaTeX formulas, Python snippets, and pro tips) with a tactile **"Got it → Next"** button and a **"Skip to Quiz"** shortcut — plus a quick **Review Notes** book icon in the quiz top bar to peek back anytime without losing progress.
- **Redesigned ML Mastery App Icon:** High-contrast dark slate launcher icon featuring our emerald-green & electric-blue geometric ML mascot emblem across Android adaptive icons and multi-resolution Windows `.ico`.
- **Winding Skill-Tree Home Path:** Progress through all **13 ML Units (169 offline lessons)** along an interactive winding path with colorful unit banners, pulsing `START` node ring, gold crowned mastered nodes, and one-tap **Guidebooks** — all freely unlocked with **zero paywalls and zero hearts/lives limits**.
- **5 Interactive Mini-Game Exercise Types:** Every lesson blends:
  1. Conceptual & Scenario Multiple Choice (with LaTeX & Python code snippets)
  2. Interactive **Match Pairs** grids
  3. **Fill-in-the-Blank** Python / ML token drills
  4. **Tap-to-Build** equation & code expression builders
  5. **Quick True / False Speed Checks**
- **3D Tactile Polish, Mascot & Celebrations:** Tactile 3D raised buttons with haptic feedback, gleaming animated lesson progress bar, shake on mistake, sliding green/red explanation drawers, our animated vector ML owl-bot mascot (**Byte**), and a **Lesson Complete Confetti Celebration** with XP count-up & streak tracking.
- **Sticky Gamified Header:** Animated **Streak Flame**, **Total XP**, **Daily Goal Ring**, and instant **Sound Mute Toggle**.
- **Synthesized Offline Sound Effects:** Crisp bundled `.wav` chimes, taps, gentle wrong-answer thuds, and celebration fanfare stored in `assets/sounds/` (100% offline, toggleable anytime).

---

## Core Offline Engine & Privacy Guarantee

- **Zero accounts, zero login, zero ads, zero Firebase, zero cloud sync, zero runtime internet calls.**
- **Deep Offline Guidebooks (13 Units, 169 Lessons):** Core intuition, real-world motivation, offline LaTeX derivations (`flutter_math_fork`), dual **From-Scratch NumPy** & **Scikit-Learn** worked examples with offline syntax highlighting, practical tuning guides, and a collapsible SQLite **Per-Lesson Scratchpad**.
- **Adaptive Learning Core:** SM-2 Spaced Repetition (`Again / Hard / Good / Easy`), dynamic 0–100% mastery tracking with forgetting decay, and an auto-populated **26-Algorithm Comparison Matrix**.
- **Local SQLite + SHA-256 Backups:** Persisted via `sqflite` (Android) and `sqflite_common_ffi` + native `sqlite3` (Windows x64 & ARM64), with tamper-checked `.json` export/import.

---

## Local Development & Verification

```powershell
# Install dependencies
flutter pub get

# Static analysis & full unit/widget test suite
flutter analyze
flutter test

# Local release builds
.\scripts\build_android.ps1
.\scripts\build_windows.ps1
```
