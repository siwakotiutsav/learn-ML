import type { CaptionCue, PlaybackSpeed } from '../types/lesson';
import {
  getActiveVoiceLabel,
  getCachedVoiceStatus,
  refreshVoiceStatus,
  synthesizeWithSherpa,
  type SynthesizedSegmentResult,
  type VoiceRuntimeStatus,
} from './voiceManager';

export type NarrationEngineMode =
  | 'sherpa-native'
  | 'sherpa-audio'
  | 'speech-synthesis'
  | 'visual-clock';

export interface NarrationStateSnapshot {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  speed: PlaybackSpeed;
  engineMode: NarrationEngineMode;
  engineLabel: string;
  isNeuralVoice: boolean;
  isBuffering: boolean;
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
 * Multi-Tier Voice-First Narration Controller:
 *  Tier 1 (`sherpa-native`): On-device Sherpa-ONNX (Kokoro-82M / Piper VITS) via native Android
 *    or Desktop runtime. Synthesizes & caches each sentence WAV locally AND pre-buffers cue[i+1]
 *    in the background while cue[i] speaks for zero-wait Airplane Mode playback.
 *  Tier 2 (`sherpa-audio`): Pre-generated lesson `.wav`/`.mp3` listed in `media-manifest.json`.
 *  Tier 3 (`speech-synthesis`): Clean browser speech fallback with clear status pill linking
 *    1-tap to Voice Settings to install a neural Sherpa-ONNX voice.
 */
export class HybridNarrationEngine {
  private audioUrl: string;
  private hasLocalAudio: boolean;
  private captions: CaptionCue[];
  private duration: number;
  private onUpdate: (snapshot: NarrationStateSnapshot) => void;
  private onEnded?: () => void;

  private audioEl: HTMLAudioElement | null = null;
  private segmentAudioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;

  private engineMode: NarrationEngineMode = 'speech-synthesis';
  private engineLabel = 'Fallback TTS';
  private isNeuralVoice = false;
  private isBuffering = false;
  private activeVoiceModelId: string | null = null;

  private isPlaying = false;
  private currentTime = 0;
  private speed: PlaybackSpeed = 1;
  private loopEndTime: number | null = null;
  private rafId: number | null = null;
  private lastTickMs = 0;
  private spokenCueId: string | null = null;
  private playNonce = 0;
  private disposed = false;

  // In-memory blob URL cache for pre-buffered Sherpa-ONNX cue segments
  private segmentCache = new Map<string, SynthesizedSegmentResult>();
  private segmentPending = new Map<string, Promise<SynthesizedSegmentResult | null>>();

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

    void this.initEngine();
  }

  private async initEngine(): Promise<void> {
    let status: VoiceRuntimeStatus | null = getCachedVoiceStatus();
    if (!status) {
      try {
        status = await refreshVoiceStatus();
      } catch {
        status = null;
      }
    }
    if (this.disposed) return;

    // Tier 1: Real on-device Sherpa-ONNX runtime with an active installed model
    if (status?.runtimeAvailable && status.activeModelId) {
      this.activeVoiceModelId = status.activeModelId;
      this.engineMode = 'sherpa-native';
      const badge = getActiveVoiceLabel(status);
      this.engineLabel = badge.label;
      this.isNeuralVoice = true;
      this.emit();
      // Quietly pre-buffer the first sentence so pressing Listen starts instantly
      if (this.captions.length > 0) {
        void this.prefetchCue(0);
      }
      return;
    }

    // Tier 2: Pre-generated static audio file
    if (this.hasLocalAudio && this.audioUrl) {
      await this.initLocalAudio();
      return;
    }

    // Tier 3: Clean browser speech fallback
    this.setFallbackMode();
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
      this.engineLabel = 'Sherpa-ONNX: Studio Audio';
      this.isNeuralVoice = true;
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
    this.engineLabel = hasSpeech ? 'Fallback TTS' : 'Visual Captions';
    this.isNeuralVoice = false;
    this.emit();
  }

  private cacheKeyForCue(cue: CaptionCue): string {
    return `${this.activeVoiceModelId ?? 'none'}|${this.speed.toFixed(2)}|${cue.id}`;
  }

  private prefetchCue(cueIndex: number): Promise<SynthesizedSegmentResult | null> {
    if (this.disposed || this.engineMode !== 'sherpa-native' || !this.activeVoiceModelId) {
      return Promise.resolve(null);
    }
    const cue = this.captions[cueIndex];
    if (!cue) return Promise.resolve(null);

    const key = this.cacheKeyForCue(cue);
    const cached = this.segmentCache.get(key);
    if (cached) return Promise.resolve(cached);

    const inflight = this.segmentPending.get(key);
    if (inflight) return inflight;

    const promise = synthesizeWithSherpa({
      text: cue.text,
      modelId: this.activeVoiceModelId,
      speed: this.speed,
      speakerId: 0,
    })
      .then((res) => {
        this.segmentPending.delete(key);
        if (this.disposed) {
          if (res?.revokeAfterUse) URL.revokeObjectURL(res.audioUrl);
          return null;
        }
        if (res) {
          this.segmentCache.set(key, res);
          this.engineLabel = res.engineLabel;
        }
        return res;
      })
      .catch(() => {
        this.segmentPending.delete(key);
        return null;
      });

    this.segmentPending.set(key, promise);
    return promise;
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
    } else if (this.engineMode === 'sherpa-native') {
      void this.playSherpaNativeCue(this.getActiveCueIndex());
    } else {
      this.speakActiveCue(true);
    }

    this.startRaf();
    this.emit();
  }

  private async playSherpaNativeCue(cueIndex: number): Promise<void> {
    if (this.disposed || !this.isPlaying) return;
    const cue = this.captions[cueIndex];
    if (!cue) return;

    const nonce = ++this.playNonce;
    this.stopSegmentAudio();
    this.spokenCueId = cue.id;
    this.isBuffering = !this.segmentCache.has(this.cacheKeyForCue(cue));
    this.emit();

    // Immediately pre-buffer the NEXT sentence in parallel so transitions have zero gap
    if (cueIndex + 1 < this.captions.length) {
      void this.prefetchCue(cueIndex + 1);
    }

    const result = await this.prefetchCue(cueIndex);
    if (this.disposed || !this.isPlaying || nonce !== this.playNonce) return;

    this.isBuffering = false;
    if (!result) {
      // Graceful fallback if native synthesis fails on this host
      this.setFallbackMode();
      this.speakActiveCue(true);
      return;
    }

    const el = new Audio(result.audioUrl);
    this.segmentAudioEl = el;
    el.onended = () => {
      if (this.disposed || !this.isPlaying || nonce !== this.playNonce) return;
      if (this.loopEndTime !== null && cue.endTime >= this.loopEndTime) {
        this.currentTime = this.loopEndTime;
        this.pause();
        return;
      }
      const nextIdx = cueIndex + 1;
      if (nextIdx < this.captions.length) {
        this.currentTime = this.captions[nextIdx].startTime;
        void this.playSherpaNativeCue(nextIdx);
      } else {
        this.currentTime = this.duration;
        this.isPlaying = false;
        this.loopEndTime = null;
        this.stopRaf();
        this.emit();
        this.onEnded?.();
      }
    };

    try {
      await el.play();
      this.emit();
    } catch {
      this.setFallbackMode();
      this.speakActiveCue(true);
    }
  }

  private stopSegmentAudio(): void {
    if (this.segmentAudioEl) {
      this.segmentAudioEl.onended = null;
      this.segmentAudioEl.pause();
      this.segmentAudioEl.src = '';
      this.segmentAudioEl = null;
    }
  }

  public pause(): void {
    this.isPlaying = false;
    this.isBuffering = false;
    this.loopEndTime = null;
    this.playNonce++;
    this.stopRaf();
    if (this.audioEl) this.audioEl.pause();
    this.stopSegmentAudio();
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
    } else if (this.engineMode === 'sherpa-native' && this.isPlaying) {
      void this.playSherpaNativeCue(this.getActiveCueIndex(clamped));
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
    } else if (this.engineMode === 'speech-synthesis') {
      this.cancelSpeech();
      this.speakActiveCue(true);
    }
    this.emit();
  }

  public setSpeed(speed: PlaybackSpeed): void {
    this.speed = speed;
    if (this.audioEl) {
      this.audioEl.playbackRate = speed;
    } else if (this.engineMode === 'sherpa-native' && this.isPlaying) {
      void this.playSherpaNativeCue(this.getActiveCueIndex());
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
      } else if (this.engineMode === 'sherpa-native') {
        const cueIdx = this.getActiveCueIndex();
        const cue = this.captions[cueIdx];
        if (cue && this.segmentAudioEl && Number.isFinite(this.segmentAudioEl.duration) && this.segmentAudioEl.duration > 0) {
          const frac = Math.min(1, this.segmentAudioEl.currentTime / this.segmentAudioEl.duration);
          this.currentTime = cue.startTime + frac * (cue.endTime - cue.startTime);
        }
      } else {
        const dtSec = Math.min(0.12, Math.max(0, (nowMs - this.lastTickMs) / 1000));
        this.currentTime += dtSec * this.speed;
        this.speakActiveCue(false);
      }
      this.lastTickMs = nowMs;

      if (
        this.engineMode !== 'sherpa-native' &&
        this.loopEndTime !== null &&
        this.currentTime >= this.loopEndTime
      ) {
        this.currentTime = this.loopEndTime;
        this.pause();
        return;
      }

      if (this.engineMode !== 'sherpa-native' && this.currentTime >= this.duration) {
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
    if (!this.isPlaying || this.isBuffering) return idleBars();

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
      engineLabel: this.engineLabel,
      isNeuralVoice: this.isNeuralVoice,
      isBuffering: this.isBuffering,
      activeCueIndex: this.getActiveCueIndex(),
      waveformLevels: this.computeWaveformLevels(),
      loopEndTime: this.loopEndTime,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.playNonce++;
    this.stopRaf();
    this.cancelSpeech();
    this.stopSegmentAudio();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.src = '';
    }
    for (const seg of this.segmentCache.values()) {
      if (seg.revokeAfterUse) URL.revokeObjectURL(seg.audioUrl);
    }
    this.segmentCache.clear();
    void this.audioCtx?.close();
  }
}
