import type { CaptionCue, PlaybackSpeed } from '../types/lesson';

export type NarrationEngineMode = 'sherpa-audio' | 'speech-synthesis' | 'visual-clock';

export interface NarrationStateSnapshot {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  speed: PlaybackSpeed;
  engineMode: NarrationEngineMode;
  activeCueIndex: number;
  waveformLevels: number[];
  loopEndTime: number | null;
}

const WAVEFORM_BARS = 32;

function idleBars(): number[] {
  return Array.from({ length: WAVEFORM_BARS }, (_, i) => {
    const centerBias = 1 - Math.abs(i - WAVEFORM_BARS / 2) / (WAVEFORM_BARS / 2);
    return 0.08 + centerBias * 0.1;
  });
}

/**
 * Hybrid Voice-First Narration Controller:
 *  1. When `hasLocalAudio` is true (verified from `media-manifest.json`), loads the
 *     pre-generated Sherpa-ONNX `.wav`/`.mp3` file with real-time Web Audio `AnalyserNode`
 *     waveform extraction.
 *  2. Otherwise falls back cleanly to browser Web Speech API (`speechSynthesis`) synced
 *     frame-by-frame to caption timestamps—with zero 404 network probes!
 */
export class HybridNarrationEngine {
  private audioUrl: string;
  private hasLocalAudio: boolean;
  private captions: CaptionCue[];
  private duration: number;
  private onUpdate: (snapshot: NarrationStateSnapshot) => void;
  private onEnded?: () => void;

  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;

  private engineMode: NarrationEngineMode = 'speech-synthesis';
  private isPlaying = false;
  private currentTime = 0;
  private speed: PlaybackSpeed = 1;
  private loopEndTime: number | null = null;
  private rafId: number | null = null;
  private lastTickMs = 0;
  private spokenCueId: string | null = null;
  private disposed = false;

  constructor(params: {
    audioUrl: string;
    hasLocalAudio: boolean;
    captions: CaptionCue[];
    duration: number;
    onUpdate: (snapshot: NarrationStateSnapshot) => void;
    onEnded?: () => void;
  }) {
    this.audioUrl = params.audioUrl;
    this.hasLocalAudio = params.hasLocalAudio;
    this.captions = params.captions;
    this.duration = params.duration;
    this.onUpdate = params.onUpdate;
    this.onEnded = params.onEnded;

    if (this.hasLocalAudio && this.audioUrl) {
      void this.initLocalAudio();
    } else {
      this.setFallbackMode();
    }
  }

  private async initLocalAudio(): Promise<void> {
    try {
      const el = new Audio(this.audioUrl);
      el.preload = 'metadata';
      el.crossOrigin = 'anonymous';
      el.playbackRate = this.speed;

      await new Promise<void>((resolve, reject) => {
        el.onloadedmetadata = () => resolve();
        el.onerror = () => reject(new Error('Audio decode failed'));
      });

      if (this.disposed) return;

      this.audioEl = el;
      this.engineMode = 'sherpa-audio';
      if (Number.isFinite(el.duration) && el.duration > 1) {
        this.duration = Math.max(this.duration, el.duration);
      }

      el.onended = () => {
        this.isPlaying = false;
        this.loopEndTime = null;
        this.stopRaf();
        this.emit();
        this.onEnded?.();
      };

      this.emit();
    } catch {
      this.setFallbackMode();
    }
  }

  private setFallbackMode(): void {
    const hasSpeech =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined';
    this.engineMode = hasSpeech ? 'speech-synthesis' : 'visual-clock';
    this.emit();
  }

  private ensureWebAudioAnalyser(): void {
    if (!this.audioEl || this.analyser) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.audioCtx = new Ctx();
      const source = this.audioCtx.createMediaElementSource(this.audioEl);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      source.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
    } catch {
      // Fallback smoothly to synthetic envelope
    }
  }

  public play(): void {
    if (this.disposed) return;
    if (this.currentTime >= this.duration - 0.15) {
      this.currentTime = 0;
    }

    this.isPlaying = true;
    this.lastTickMs = performance.now();

    if (this.engineMode === 'sherpa-audio' && this.audioEl) {
      this.ensureWebAudioAnalyser();
      void this.audioCtx?.resume();
      this.audioEl.currentTime = this.currentTime;
      this.audioEl.playbackRate = this.speed;
      void this.audioEl.play().catch(() => {
        this.setFallbackMode();
        this.speakActiveCue(true);
      });
    } else {
      this.speakActiveCue(true);
    }

    this.startRaf();
    this.emit();
  }

  public pause(): void {
    this.isPlaying = false;
    this.loopEndTime = null;
    this.stopRaf();
    if (this.audioEl) this.audioEl.pause();
    this.cancelSpeech();
    this.emit();
  }

  public togglePlay(): void {
    if (this.isPlaying) this.pause();
    else this.play();
  }

  public seek(seconds: number): void {
    const clamped = Math.max(0, Math.min(this.duration, seconds));
    this.currentTime = clamped;
    this.spokenCueId = null;

    if (this.engineMode === 'sherpa-audio' && this.audioEl) {
      this.audioEl.currentTime = clamped;
    } else if (this.isPlaying) {
      this.cancelSpeech();
      this.speakActiveCue(true);
    }
    this.emit();
  }

  public replayLast10Seconds(): void {
    this.loopEndTime = null;
    this.seek(Math.max(0, this.currentTime - 10));
    if (!this.isPlaying) this.play();
  }

  public playSegment(startTime: number, endTime: number): void {
    this.loopEndTime = Math.min(this.duration, endTime);
    this.seek(startTime);
    if (!this.isPlaying) {
      this.play();
    } else if (this.engineMode !== 'sherpa-audio') {
      this.cancelSpeech();
      this.speakActiveCue(true);
    }
    this.emit();
  }

  public setSpeed(speed: PlaybackSpeed): void {
    this.speed = speed;
    if (this.audioEl) {
      this.audioEl.playbackRate = speed;
    } else if (this.isPlaying) {
      this.cancelSpeech();
      this.spokenCueId = null;
      this.speakActiveCue(true);
    }
    this.emit();
  }

  private getActiveCueIndex(timeSec = this.currentTime): number {
    for (let i = 0; i < this.captions.length; i++) {
      const cue = this.captions[i];
      if (timeSec >= cue.startTime && timeSec < cue.endTime) return i;
    }
    if (timeSec >= this.duration && this.captions.length > 0) {
      return this.captions.length - 1;
    }
    return 0;
  }

  private speakActiveCue(force = false): void {
    if (this.engineMode !== 'speech-synthesis' || !this.isPlaying) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const cue = this.captions[this.getActiveCueIndex()];
    if (!cue) return;
    if (!force && this.spokenCueId === cue.id) return;

    this.spokenCueId = cue.id;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(cue.text);
    utterance.rate = Math.min(1.65, Math.max(0.75, this.speed * 1.04));
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => /natural|neural|aria|guy|samantha|google us english/i.test(v.name)) ??
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) utterance.voice = preferred;

    window.speechSynthesis.speak(utterance);
  }

  private cancelSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.spokenCueId = null;
  }

  private startRaf(): void {
    this.stopRaf();
    const tick = (nowMs: number) => {
      if (!this.isPlaying || this.disposed) return;

      if (this.engineMode === 'sherpa-audio' && this.audioEl) {
        this.currentTime = this.audioEl.currentTime;
      } else {
        const dtSec = Math.min(0.12, Math.max(0, (nowMs - this.lastTickMs) / 1000));
        this.currentTime += dtSec * this.speed;
        this.speakActiveCue(false);
      }
      this.lastTickMs = nowMs;

      if (this.loopEndTime !== null && this.currentTime >= this.loopEndTime) {
        this.currentTime = this.loopEndTime;
        this.pause();
        return;
      }

      if (this.currentTime >= this.duration) {
        this.currentTime = this.duration;
        this.isPlaying = false;
        this.loopEndTime = null;
        this.cancelSpeech();
        this.emit();
        this.onEnded?.();
        return;
      }

      this.emit();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopRaf(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private computeWaveformLevels(): number[] {
    if (!this.isPlaying) return idleBars();

    if (this.analyser && this.freqData) {
      this.analyser.getByteFrequencyData(this.freqData);
      const step = Math.max(1, Math.floor(this.freqData.length / WAVEFORM_BARS));
      return Array.from({ length: WAVEFORM_BARS }, (_, i) => {
        const raw = this.freqData![Math.min(this.freqData!.length - 1, i * step)] / 255;
        return Math.max(0.12, Math.min(1, raw * 1.15));
      });
    }

    const t = this.currentTime * 6.5;
    return Array.from({ length: WAVEFORM_BARS }, (_, i) => {
      const center = 1 - Math.abs(i - WAVEFORM_BARS / 2) / (WAVEFORM_BARS / 2);
      const w1 = Math.sin(t + i * 0.48) * 0.5 + 0.5;
      const w2 = Math.cos(t * 1.7 - i * 0.31) * 0.5 + 0.5;
      const gate = Math.sin(t * 0.9) > -0.45 ? 1 : 0.38;
      return Math.max(0.12, Math.min(0.98, (0.18 + center * 0.45 + w1 * w2 * 0.48) * gate));
    });
  }

  private emit(): void {
    this.onUpdate({
      isPlaying: this.isPlaying,
      currentTime: this.currentTime,
      duration: this.duration,
      speed: this.speed,
      engineMode: this.engineMode,
      activeCueIndex: this.getActiveCueIndex(),
      waveformLevels: this.computeWaveformLevels(),
      loopEndTime: this.loopEndTime,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopRaf();
    this.cancelSpeech();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
    }
    void this.audioCtx?.close();
  }
}
