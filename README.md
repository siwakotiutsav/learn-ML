# Machine Learning by Utsav

A voice-first, visual intuition studio for learning core machine learning concepts through spoken physical analogies, interactive geometric sandboxes, visual flashcards, and SM-2 spaced repetition.

Built in a minimalist monochrome aesthetic inspired by [siwakotiutsav.com.np](https://siwakotiutsav.com.np) — **Pitch Black** (`#000000`) by default with a **Pure White** (`#FFFFFF`) light mode toggle.

---

## Live Web App & Native Installers

- **Interactive Web App (GitHub Pages):** https://siwakotiutsav.github.io/learn-ML/
- **Latest GitHub Release (All Platforms):** https://github.com/siwakotiutsav/learn-ML/releases/latest

| Platform | Package Format | Download |
| :--- | :--- | :--- |
| **Web** | Instant Browser App (GitHub Pages) | [Open Web App](https://siwakotiutsav.github.io/learn-ML/) |
| **Windows (x64 & ARM64)** | Native NSIS Installer (`.exe`) | [Download from Latest Release](https://github.com/siwakotiutsav/learn-ML/releases/latest) |
| **macOS (Apple Silicon & Intel)** | Universal Disk Image (`.dmg`) | [Download from Latest Release](https://github.com/siwakotiutsav/learn-ML/releases/latest) |
| **Linux (x64)** | `.AppImage` & `.deb` Installer | [Download from Latest Release](https://github.com/siwakotiutsav/learn-ML/releases/latest) |
| **Android (Phones & Tablets)** | Native Package (`.apk` & `.aab`) | [Download `Machine-Learning-by-Utsav-Android.apk`](https://github.com/siwakotiutsav/learn-ML/releases/latest/download/Machine-Learning-by-Utsav-Android.apk) |

> Checksums for every release artifact are published alongside the installers in `SHA256SUMS.txt` on the [latest release page](https://github.com/siwakotiutsav/learn-ML/releases/latest).

---

## Learning Philosophy & 4-Stage Loop

**Machine Learning by Utsav** focuses strictly on physical and geometric understanding—no syntax trivia, no code editors, and no artificial streaks:

1. **Listen & Watch:** Concise 1–3 minute spoken explanations paired with timestamp-synced captions, subtle audio waveforms, playback speed controls (`0.75x`, `1x`, `1.25x`, `1.5x`), **Replay 10s**, and hybrid video/live-SVG visuals.
2. **Explore:** Direct manipulation sandboxes where dragging points or tuning parameters updates the underlying math and geometry in real time.
3. **Active Recall:** Visual flip flashcards featuring clean conceptual diagrams and KaTeX equations.
4. **Reinforce:** Scenario-based quizzes driven by a local **SM-2 spaced-repetition engine** (`localStorage`). Missing a scenario provides a **Replay exact explanation** button that jumps directly to the matching narration timestamp and reschedules the concept sooner.

### Starter Lessons
1. **Gradient Descent** — Foggy valley physical analogy, interactive loss landscape, draggable marble, tangent slope indicator, and learning rate ($\eta$) sandbox.
2. **Bias-Variance Tradeoff** — Archery target dispersion analogy, real-time least-squares polynomial degree (`1`–`9`) curve fitting, and measurement noise ($\sigma$) control.
3. **Attention Mechanism** — Dynamic spotlight analogy, interactive Query–Key alignment beams, context switching, Softmax temperature ($\tau$) slider, and live attention weight matrix.

---

## Local Audio & Drop-In Video Pipeline

- **Sherpa-ONNX Local Voiceover:** Place pre-generated `.wav` or `.mp3` narrations in `public/audio/<lesson-id>.wav`. When no local audio file is present, the player automatically falls back to browser speech synthesis synced to the exact same timestamps.
- **Prebuilt Lesson Clips:** Place optional `.mp4` clips in `public/videos/<lesson-id>.mp4` to play before transitioning into the interactive sandbox.
- **Media Generator Script:** Use `scripts/generate_lesson.py` to synthesize local Sherpa-ONNX (Kokoro or Piper) audio and render pitch-black Manim animations directly into `public/audio/` and `public/videos/`.

---

## Development

```bash
# Install dependencies
npm install

# Run local web studio
npm run dev

# Typecheck & production build
npm run typecheck
npm run build

# Build native installers locally
npm run dist:win      # Windows NSIS .exe installers
npm run dist:mac      # macOS universal .dmg
npm run dist:linux    # Linux .AppImage & .deb
npm run android:sync  # Sync dist/ into Capacitor Android project
```

All source code, web deployments, and native releases live inside this single repository (`siwakotiutsav/learn-ML`).
