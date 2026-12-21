# Learn ML — ML Mastery (`v1.0.0`)

A **100% offline-first**, cross-platform Machine Learning Mastery app built with **Flutter (Dart)** for **Android (phones & tablets)** and **Windows (x64 & ARM64)**.

---

## Direct Downloads (`v1.0.0`)

Download the latest installers/packages directly (no need to browse Releases):

| Platform | Architecture / Target | Direct Download | Checksum |
| :--- | :--- | :--- | :--- |
| **Android** | Universal APK (Phones & Tablets — Recommended) | [Download `ml-mastery-android-universal.apk`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-android-universal.apk) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/SHA256SUMS.txt) |
| **Android** | ARM64 (`arm64-v8a`, modern Android phones/tablets) | [Download `ml-mastery-android-arm64-v8a.apk`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-android-arm64-v8a.apk) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/SHA256SUMS.txt) |
| **Android** | ARMv7 (`armeabi-v7a`, older 32-bit Android) | [Download `ml-mastery-android-armeabi-v7a.apk`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-android-armeabi-v7a.apk) | [SHA256SUMS.txt](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/SHA256SUMS.txt) |
| **Windows** | **ARM64** Portable Desktop ZIP (Snapdragon / Surface ARM) | [Download `ml-mastery-windows-arm64.zip`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-windows-arm64.zip) | [SHA-256](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-windows-arm64.zip.sha256) |
| **Windows** | **x64** Portable Desktop ZIP (Intel / AMD 64-bit) | [Download `ml-mastery-windows-x64.zip`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-windows-x64.zip) | [SHA-256](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/ml-mastery-windows-x64.zip.sha256) |

> **Tip:** On Windows, unzip the folder and run `ml_mastery.exe`. On Android, tap the `.apk` file to install. All progress can be transferred offline between your devices using **Settings → Export / Import Progress (`.json`)** with SHA-256 verification.

---

## Offline & Privacy Guarantee

- **Zero accounts, zero login, zero Firebase, zero cloud sync, zero runtime internet calls.**
- **13 Complete ML Modules** recursively crawled 2–3 levels deep from GeeksforGeeks and digitized into **169 standalone offline lesson JSON files** (`assets/data/sitemap.json` + `assets/data/lessons/*.json`).
- **Local SQLite Persistence** via `sqflite` (Android) and `sqflite_common_ffi` + native `sqlite3` (Windows x64 & ARM64).
- **SHA-256 Verified Export / Import (`.json`)** to transfer mastery scores, quiz history, SM-2 schedules, and personal notes across your Windows PC, Android tablet, and Android phone without creating an account.

---

## Core Features

1. **Deep Offline Curriculum (13 Modules, 169 Lessons)**
   - Core intuition, real-world motivation, mental models, and crawled reference digests.
   - Offline LaTeX mathematical derivations & notation rendered via `flutter_math_fork`.
   - Dual concrete worked examples (**From-Scratch NumPy** + **Scikit-Learn**) with offline Python syntax highlighting and copy-to-clipboard.
   - Assumptions, edge cases, pitfalls, hyperparameter guide, and *When to Use vs. Avoid*.
   - 6 progressive quiz questions per lesson (**Beginner → Intermediate → Expert**) with step-by-step explanations of why the right answer works and why each wrong option fails.
2. **Adaptive ML-Based Learning Engine**
   - **SM-2 Spaced Repetition** (`Again / Hard / Good / Easy`) across flashcards, formulas, and missed quiz questions.
   - **Dynamic Mastery (0–100%)** combining difficulty-weighted recency quiz accuracy, confidence ratings, and Ebbinghaus forgetting decay.
   - **Progressive Adaptive Quizzing** escalating on streaks and dropping back with targeted mini-explanations on misses.
   - **Smart Home Dashboard** with *Next Best Lesson*, *Due for Review*, *Weakest Topic Drill*, study streak, and a 13-Module Mastery Heatmap.
3. **Responsive Phone, Tablet & Desktop UI**
   - Dark mode (with optional Light mode) persisted locally.
   - Split-view layout with persistent collapsible curriculum sidebar & instant offline full-text search on Tablet & Windows Desktop; bottom navigation on Android phones.
   - Collapsible **Per-Lesson Scratchpad** drawer saving personal notes to SQLite.
   - Auto-populated **Algorithm Comparison Matrix** covering 26 ML algorithms.

---

## Local Development & Builds

```powershell
# Install dependencies
flutter pub get

# Run full unit + widget + offline verification suite
flutter test

# Build Android Release APK (requires Android SDK)
.\scripts\build_android.ps1 -SplitPerAbi

# Build Windows Release Portable Zip (x64 or ARM64, requires Visual Studio Desktop C++ workload)
.\scripts\build_windows.ps1
```

Automated CI builds for **Android APK**, **Windows x64**, and **Windows ARM64** are configured in `.github/workflows/build-release.yml`.
