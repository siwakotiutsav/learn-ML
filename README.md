# Machine Learning by Utsav

A voice-first, visual intuition studio for learning machine learning concepts through on-device neural narration (**Sherpa-ONNX**), live geometric sandboxes, visual flashcards, and a local recurrent adaptive learning engine.

Designed in a minimalist monochrome aesthetic inspired by [siwakotiutsav.com.np](https://siwakotiutsav.com.np) — **Pitch Black** (`#000000`) by default with a **Pure White** (`#FFFFFF`) light mode toggle.

---

## Live Web App & Native Installers

- **Interactive Web App (GitHub Pages):** https://siwakotiutsav.com.np/learn-ML/
- **Latest GitHub Release (All Platforms):** https://github.com/siwakotiutsav/learn-ML/releases/latest

| Platform | Package Format | Download |
| :--- | :--- | :--- |
| **Web** | Instant Browser App (GitHub Pages) | [Open Web App](https://siwakotiutsav.com.np/learn-ML/) |
| **Android (Phones & Tablets)** | Full Offline APK with Native Sherpa-ONNX Runtime (`.apk` & `.aab`) | [Download `Machine-Learning-by-Utsav-Android.apk`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/Machine-Learning-by-Utsav-Android.apk) |
| **Windows (x64 & ARM64)** | Native NSIS Installer (`.exe`) | [Download from Latest Release](https://github.com/siwakotiutsav/learn-ML/releases/latest) |
| **macOS (Apple Silicon & Intel)** | Universal Disk Image (`.dmg`) | [Download from Latest Release](https://github.com/siwakotiutsav/learn-ML/releases/latest) |
| **Linux (x64)** | `.AppImage` & `.deb` Installer | [Download from Latest Release](https://github.com/siwakotiutsav/learn-ML/releases/latest) |

> SHA-256 checksums for every release artifact are published in `SHA256SUMS.txt` on the [latest release page](https://github.com/siwakotiutsav/learn-ML/releases/latest).

---

## Core Architecture

### 1. Real On-Device Sherpa-ONNX Voice Studio (`Settings → Voice & Models`)
- **Native Android & Desktop Runtime:** Bundles native Sherpa-ONNX C++ ONNX libraries (`arm64-v8a` & `armeabi-v7a`) inside the Android APK and connects via native IPC on Desktop.
- **In-App Voice Module Manager:** Browse, download (with live progress & storage metrics), preview, switch, delete, or locally import (`.onnx` + `tokens.txt` + `voices.bin`) offline voice models:
  - **Kokoro-82M (int8)** — Studio-quality natural English narration (recommended default)
  - **Piper VITS — Lessac / Amy (int8)** — Fast, lightweight offline English voices for low-RAM devices
- **Zero-Wait Offline Playback:** Synthesizes and caches lesson WAV segments locally and automatically pre-buffers the next sentence while the current sentence speaks so playback runs smoothly in Airplane Mode.

### 2. Strict 5-Stage Progressive Curriculum (170 Ordered Lessons)
Every lesson carries an explicit `orderIndex` (`#1`–`#170`) and verified acyclic `prerequisites` graph flowing strictly from intuition to modern systems:
1. **Stage 1 — Foundations** (`#1`–`#55`): ML fundamentals, data geometry, vectors, dot products, matrices, probability, Bayes' theorem, statistics, feature scaling, outliers, and EDA.
2. **Stage 2 — Core Optimization & Learning** (`#56`–`#77`): Differentiation, **Gradient Descent**, train/validation splits, cross-validation, overfitting, **Bias-Variance Tradeoff**, regularization, ROC/AUC, and hyperparameter optimization.
3. **Stage 3 — Classical Models** (`#78`–`#140`): Linear/logistic regression, k-NN, Naïve Bayes, decision trees, SVMs, ensembles (Bagging, Boosting, XGBoost), clustering, PCA/manifolds, and ARIMA/SARIMA time series.
4. **Stage 4 — Neural Networks & Representations** (`#141`–`#144`): Softmax activation geometry, semi-supervised, and self-supervised learning.
5. **Stage 5 — Modern AI, Reinforcement Learning & Systems** (`#145`–`#170`): **Attention Mechanism**, MDPs, Bellman equation, Q-Learning, SARSA, policy gradients, Actor-Critic, deployment, and MLOps.

### 3. Recurrent Adaptive Learning & Feedback Engine
- Tracks a per-concept mastery vector locally (`masteryScore`, forgetting-curve `confidenceStability`, misconception `errorPatterns`, SM-2 `easeFactor`/`intervalDays`/`nextReviewAt`, and `responseLatency`).
- **Backward Prerequisite Propagation:** Missing a scenario or rating a recall card "Again" gently lowers confidence on its prerequisites and surfaces them immediately in **Today's Adaptive Session**.
- **Dynamic Pacing & Micro-Feedback:** Orders scenarios dynamically by mastery (`foundational` → `intermediate` → `advanced`), explains the exact misconception behind each distractor, offers a 1-tap **Replay exact explanation** audio jump, and queues a same-session reinforcement retry.

---

## Development

```bash
# Install dependencies
npm install

# Run local web studio
npm run dev

# Typecheck & production build
npm run typecheck
npm run build:pages

# Build native installers locally
npm run dist:win      # Windows NSIS .exe installers
npm run dist:mac      # macOS universal .dmg
npm run dist:linux    # Linux .AppImage & .deb
npm run android:sync  # Sync full offline bundle into Capacitor Android project
```

All source code, GitHub Pages deployments, and native installers live inside this single repository (`siwakotiutsav/learn-ML`).
