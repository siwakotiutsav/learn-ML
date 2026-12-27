# Drop-In Sherpa-ONNX Audio Directory

Place pre-generated local **Sherpa-ONNX** (Kokoro / Piper) narration files here using the lesson ID as filename:

- `gradient-descent.wav` (or `.mp3`)
- `bias-variance.wav`
- `attention-transformers.wav`

Generate them automatically with `scripts/generate_lesson.py`. If no file is present for a lesson, ML Intuition Studio automatically falls back to browser Speech Synthesis synced to the exact same caption timestamps.
