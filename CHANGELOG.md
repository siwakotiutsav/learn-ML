# Changelog

All notable changes to **Machine Learning by Utsav** are documented in this file.
Versioning follows [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`).

## [4.4.0] - 2026-12-28

### Added
- **Interactive 5-Track Skill Tree (`InteractiveSkillTree.tsx`):** Visual connected node map across all 5 chapters (170 lessons) with clear node states (`○ Unseen`, `◐ In Progress` showing exact stage reached, `● Mastered`, `⚠ Due for Review`), per-track completion bars, and a prominent **"Resume where you left off"** card at the top of Home—zero forced locks.
- **Automatic Cross-Device Wi-Fi & Cloud Folder Sync (`syncEngine.ts`, `lanSyncBridge.cjs`, `LanSyncPlugin.java`):**
  - Unified `ml-progress.json` progress format with conflict-free **last-write-wins + highest-mastery preservation** merge logic.
  - Zero-config local Wi-Fi discovery (`_mlutsav._tcp.local`) via mDNS on Desktop (Electron) and Android `NsdManager`, 1-time 4-digit PIN / QR pairing with local bearer token trust, and automatic peer sync whenever devices share Wi-Fi.
  - Cloud Folder auto-sync for Google Drive / OneDrive via File System Access API (Web/Desktop) and Storage Access Framework (Android), plus 1-tap Export / Import `ml-progress.json`.
- **4 Full-Body Animated Original Companions (`CompanionFigure.tsx`, `companionStore.ts`):** Copyright-safe original layered SVG + Framer Motion skeletal figures (**Scout**, **Aria**, **Bram**, and **Entropy**) adapting seamlessly to Pitch Black & Pure White themes, respecting `prefers-reduced-motion`, with `Full Body` / `Face Only` / `Off` display settings under `Settings → Companions`.
- **Eyes-Free Commute Audio Mode (`CommuteAudioMode.tsx`):** Continuous chapter-by-chapter Sherpa-ONNX audio playlist with Media Session API lock-screen & Bluetooth controls (play, pause, skip previous/next, replay 10s, playback speed).
- **Misconception Trap Cards (`MisconceptionTrapCard.tsx`):** Interactive real-world ML pipeline bug-spotting cards with immediate text and optional spoken feedback.
- **Interactive Formula Sliders (`InteractiveFormulaBar.tsx`):** Directly draggable formula variables ($\eta$, $\lambda$, $\tau$, $\theta$, $\gamma$, $\alpha$) inside lessons with a live responsive curve underneath.
- **Memory Decay Heatmap (`MemoryDecayHeatmap.tsx`):** Minimal Pitch Black / Pure White 170-cell memory strength grid reflecting live SM-2 decay, clickable directly to any lesson.
- **Optional "Explain It Back" 15-Second Mic Check (`ExplainItBackCheck.tsx`):** Skippable 15-second spoken summary recorder with 3 self-check key intuition checkpoints.
- **Unified Settings Hub (`SettingsHub.tsx`):** Clean tabbed Settings (`Voice & Models`, `Sync & Backup`, `Companions`, `About v4.4.0`).

### Changed
- Upgraded Home Dashboard (`ReviewDashboard.tsx`) and Navigation Rail (`App.tsx`) to showcase the Interactive Skill Tree, Resume banner, Memory Decay Heatmap, Commute Audio Mode, and live Wi-Fi sync status.
- Updated Android manifest permissions (`ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `CHANGE_WIFI_MULTICAST_STATE`, `RECORD_AUDIO`) for local Wi-Fi NSD sync and optional voice self-checks.

### Fixed
- Preserved exact GitHub Pages routing (`https://siwakotiutsav.com.np/learn-ML/`) and full backward compatibility with existing `localStorage` SM-2 adaptive state.

---

## [4.3.0] - 2026-12-28

### Added
- Android Edge-to-Edge `WindowInsets` (`systemBars | displayCutout | ime`) and CSS `env(safe-area-inset-*)` mobile safe-area padding.
- Oversized `>= 64px` thumb-zone `Again / Hard / Good / Easy` flashcard rating controls.
- Warm in-memory Sherpa-ONNX singleton, sentence-level pre-buffering, local `(lessonId, voiceId, sentenceHash)` WAV caching, Fast INT8 vs. High Quality voice tiers, and offline chapter pre-caching.
- Reinvented optional Python labs (`NumPy` / `scikit-learn`) and skippable coding quizzes across 164 lessons in a flexible 5-stage non-blocking flow.

---

## [4.2.0] - 2026-12-27

### Added
- Native Android Sherpa-ONNX offline runtime (`sherpa-onnx-1.13.8.aar`, `arm64-v8a` + `armeabi-v7a`) and Desktop IPC voice bridge.
- Strict 5-stage progressive curriculum ordering (`#1`–`#170`) with verified acyclic prerequisite graph.
- Local Recurrent Adaptive Feedback Engine (`adaptiveEngine.ts`) with backward prerequisite propagation and forgetting-curve stability decay.
