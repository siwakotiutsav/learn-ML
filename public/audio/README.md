# Drop-In Local Sherpa-ONNX Audio Directory

Place pre-generated local **Sherpa-ONNX** (Kokoro or Piper) narration files here using the lesson ID as filename:

- `gradient-descent.wav` (or `.mp3`)
- `bias-variance.wav`
- `attention-mechanism.wav`

Generate them automatically with `scripts/generate_lesson.py`. If no file is present for a lesson, **Machine Learning by Utsav** falls back cleanly to browser Speech Synthesis synced to the exact same caption timestamps.
