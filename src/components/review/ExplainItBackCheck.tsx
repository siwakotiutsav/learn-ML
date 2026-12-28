import { useEffect, useRef, useState } from 'react';
import { Check, Mic, MicOff, SkipForward } from 'lucide-react';
import type { Lesson } from '../../types/lesson';

interface ExplainItBackCheckProps {
  lesson: Lesson;
  onComplete: () => void;
  onSkip: () => void;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}

export function ExplainItBackCheck({
  lesson,
  onComplete,
  onSkip,
}: ExplainItBackCheckProps) {
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [finishedSpeaking, setFinishedSpeaking] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [checked, setChecked] = useState<boolean[]>([false, false, false]);

  const timerRef = useRef<number | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  // 3 concise intuition checkpoints derived cleanly from the lesson
  const checkpoints = [
    `Mental model: ${lesson.analogyTitle} — ${lesson.analogySummary}`,
    `Key mechanism: ${lesson.coreEquation.caption}`,
    `Practical insight: ${lesson.sandbox.keyInsight}`,
  ];

  const stopMic = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      recogRef.current?.stop();
    } catch {
      // ignore
    }
    recogRef.current = null;
    setRecording(false);
    setFinishedSpeaking(true);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      try {
        recogRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const startMic = () => {
    setTranscript('');
    setSecondsLeft(15);
    setFinishedSpeaking(false);
    setRecording(true);

    // Optional Web Speech API live transcription (falls back cleanly to timed speaking check offline)
    try {
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (Ctor) {
        const recog = new Ctor();
        recog.continuous = true;
        recog.interimResults = true;
        recog.lang = 'en-US';
        recog.onresult = (evt) => {
          const parts: string[] = [];
          for (let i = 0; i < evt.results.length; i++) {
            parts.push(evt.results[i][0].transcript);
          }
          setTranscript(parts.join(' ').trim());
        };
        recog.onerror = () => {
          // Graceful silent fallback to timer-only self-check
        };
        recog.start();
        recogRef.current = recog;
      }
    } catch {
      // Timer-only mode works 100% offline
    }

    timerRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          stopMic();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const toggleCheckpoint = (i: number) => {
    setChecked((prev) => prev.map((v, idx) => (idx === i ? !v : v)));
  };

  const checkedCount = checked.filter(Boolean).length;

  return (
    <div className="studio-card mx-auto max-w-2xl space-y-4 rounded-2xl p-5 text-left sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span
            className="rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold uppercase"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--fg-muted)' }}
          >
            Optional · 15-Second Explain It Back
          </span>
          <h4 className="mt-2 text-lg font-semibold">
            Summarize &ldquo;{lesson.title}&rdquo; out loud
          </h4>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--fg-muted)' }}>
            Explaining an idea in plain words exposes hidden gaps fast. Tap below for a 15-second voice check, or skip anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium"
          style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
        >
          Skip
          <SkipForward className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Mic Recorder Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
        style={{ borderColor: recording ? 'var(--accent-blue)' : 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={recording ? stopMic : startMic}
            className={
              recording
                ? 'flex h-12 w-12 items-center justify-center rounded-full border-2'
                : 'studio-btn-primary flex h-12 w-12 items-center justify-center rounded-full'
            }
            style={
              recording
                ? { borderColor: 'var(--danger)', backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }
                : undefined
            }
            aria-label={recording ? 'Stop 15 second voice check' : 'Start 15 second voice check'}
          >
            {recording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          <div>
            <div className="text-xs font-semibold">
              {recording
                ? `Listening... ${secondsLeft}s remaining`
                : finishedSpeaking
                  ? 'Great — compare your explanation against the 3 checkpoints below'
                  : 'Tap mic to speak for up to 15 seconds'}
            </div>
            {transcript && (
              <p className="mt-1 line-clamp-2 text-xs italic" style={{ color: 'var(--fg-muted)' }}>
                &ldquo;{transcript}&rdquo;
              </p>
            )}
          </div>
        </div>

        <span className="font-mono text-sm font-semibold">{secondsLeft}s</span>
      </div>

      {/* 3 Self-Check Key Intuition Checkpoints */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
          3 Key Intuition Checkpoints ({checkedCount}/3 self-checked)
        </div>
        {checkpoints.map((cp, idx) => {
          const isChecked = checked[idx];
          return (
            <button
              key={idx}
              type="button"
              onClick={() => toggleCheckpoint(idx)}
              className="flex min-h-[46px] w-full items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs leading-relaxed transition"
              style={{
                borderColor: isChecked ? 'var(--ok)' : 'var(--border)',
                backgroundColor: isChecked ? 'var(--ok-soft)' : 'var(--surface-elevated)',
                color: 'var(--fg)',
              }}
            >
              <span
                className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border"
                style={{
                  borderColor: isChecked ? 'var(--ok)' : 'var(--border-strong)',
                  backgroundColor: isChecked ? 'var(--ok)' : 'transparent',
                  color: isChecked ? '#fff' : 'transparent',
                }}
              >
                <Check className="h-3 w-3" />
              </span>
              <span>{cp}</span>
            </button>
          );
        })}
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onComplete}
          className="studio-btn-primary min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold"
        >
          Done &amp; Continue
        </button>
      </div>
    </div>
  );
}
