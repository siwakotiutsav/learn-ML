import type { CaptionCue, PlaybackSpeed } from '../types/lesson';
import {
  getActiveVoiceLabel,
  getCachedVoiceStatus,
  refreshVoiceStatus,
  splitIntoSentences,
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

interface SentenceChunk {
  key: string;
  cueIndex: number;
  text: string;
  startTime: number;
  endTime: number;
}

const WAVEFORM_BARS = 32;

function idleBars(): number[] {
  return Array.from({ length: WAVEFORM_BARS }, (_, i) => {
    const centerBias = 1 - Math.abs(i - WAVEFORM_BARS / 2) / (WAVEFORM_BARS / 2);
    return 0.08 + centerBias * 0.1;
  });
}

function buildSentenceChunks(captions: CaptionCue[]): SentenceChunk[] {
  const chunks: SentenceChunk[] = [];
  for (let cueIndex = 0; cueIndex < captions.length; cueIndex++) {
    const cue = captions[cueIndex];
    const sentences = splitIntoSentences(cue.text);
    const totalChars = Math.max(1, sentences.reduce((s, x) => s + x.length, 0));
    const cueSpan = Math.max(0.6, cue.endTime - cue.startTime);
    let cursor = cue.startTime;

    for (let sIdx = 0; sIdx < sentences.length; sIdx++) {
      const sentence = sentences[sIdx];
      const frac = sentence.length / totalChars;
      const end = sIdx === sentences.length - 1 ? cue.endTime : cursor + cueSpan * frac;
      chunks.push({
        key: `${cue.id}-s${sIdx}`,
        cueIndex,
        text: sentence,
        startTime: cursor,
        endTime: end,
      });
      cursor = end;
    }
  }
  return chunks;
}

/**
 * Low-Latency Sentence-Streaming Narration Controller:
 *  Tier 1 (`sherpa-native`): Uses the warm in-memory Sherpa-ONNX singleton. Splits captions into
 *    short sentences so sentence 1 plays immediately while sentences 2 & 3 pre-buffer in parallel,
 *    caching every synthesized WAV by (lessonId, voiceId, sentenceHash) for instant replays.
 *  Tier 2 (`sherpa-audio`): Pre-generated lesson `.wav`/`.mp3` listed in `media-manifest.json`.
 *  Tier 3 (`speech-synthesis`): Clean browser speech fallback with 1-tap Voice Settings link.
 */
export class HybridNarrationEngine {
  private lessonId: string;
  private audioUrl: string;
  private hasLocalAudio: boolean;
  private captions: CaptionCue[];
  private chunks: SentenceChunk[];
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
  private activeChunkIndex = 0;
  private playNonce = 0;
  private disposed = false;

  // In-memory blob URL cache for pre-buffered sentence chunks
  private segmentCache = new Map<string, SynthesizedSegmentResult>();
  private segmentPending = new Map<string, Promise<SynthesizedSegmentResult | null>>();

  constructor(params: {
    lessonId: string;
    audioUrl: string;
    hasLocalAudio: boolean;
    captions: CaptionCue[];
    duration: number;
    onUpdate: (snapshot: NarrationStateSnapshot) => void;
    onEnded?: () => void;
  }) {
    this.lessonId = params.lessonId;
    this.audioUrl = params.audioUrl;
    this.hasLocalAudio = params.hasLocalAudio;
    this.captions = params.captions;
    this.chunks = buildSentenceChunks(params.captions);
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

    if (status?.runtimeAvailable && status.activeModelId) {
      this.activeVoiceModelId = status.activeModelId;
      this.engineMode = 'sherpa-native';
      const badge = getActiveVoiceLabel(status);
      this.engineLabel = badge.label;
      this.isNeuralVoice = true;
      this.emit();
      // Immediately pre-buffer the first 2 short sentences so pressing Listen starts instantaneously
      if (this.chunks.length > 0) void this.prefetchChunk(0);
      if (this.chunks.length > 1) void this.prefetchChunk(1);
      return;
    }

    if (this.hasLocalAudio && this.audioUrl) {
      await this.initLocalAudio();
      return;
    }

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

  private cacheKeyForChunk(chunk: SentenceChunk): string {
    return `${this.lessonId}|${this.activeVoiceModelId ?? 'none'}|${this.speed.toFixed(2)}|${chunk.key}`;
  }

  private prefetchChunk(chunkIndex: number): Promise<SynthesizedSegmentResult | null> {
    if (this.disposed || this.engineMode !== 'sherpa-native' || !this.activeVoiceModelId) {
      return Promise.resolve(null);
    }
    const chunk = this.chunks[chunkIndex];
    if (!chunk) return Promise.resolve(null);

    const key = this.cacheKeyForChunk(chunk);
    const cached = this.segmentCache.get(key);
    if (cached) return Promise.resolve(cached);

    const inflight = this.segmentPending.get(key);
    if (inflight) return inflight;

    const promise = synthesizeWithSherpa({
      text: chunk.text,
      lessonId: this.lessonId,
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
      void this.playSherpaChunk(this.getChunkIndexAt(this.currentTime));
    } else {
      this.speakActiveCue(true);
    }

    this.startRaf();
    this.emit();
  }

  private async playSherpaChunk(chunkIndex: number): Promise<void> {
    if (this.disposed || !this.isPlaying) return;
    const chunk = this.chunks[chunkIndex];
    if (!chunk) return;

    const nonce = ++this.playNonce;
    this.activeChunkIndex = chunkIndex;
    this.stopSegmentAudio();
    this.isBuffering = !this.segmentCache.has(this.cacheKeyForChunk(chunk));
    this.emit();

    // Stream-ahead: pre-buffer next 2 short sentences in background while current sentence speaks
    if (chunkIndex + 1 < this.chunks.length) void this.prefetchChunk(chunkIndex + 1);
    if (chunkIndex + 2 < this.chunks.length) void this.prefetchChunk(chunkIndex + 2);

    const result = await this.prefetchChunk(chunkIndex);
    if (this.disposed || !this.isPlaying || nonce !== this.playNonce) return;

    this.isBuffering = false;
    if (!result) {
      this.setFallbackMode();
      this.speakActiveCue(true);
      return;
    }

    const el = new Audio(result.audioUrl);
    this.segmentAudioEl = el;
    el.onended = () => {
      if (this.disposed || !this.isPlaying || nonce !== this.playNonce) return;
      if (this.loopEndTime !== null && chunk.endTime >= this.loopEndTime - 0.05) {
        this.currentTime = this.loopEndTime;
        this.pause();
        return;
      }
      const nextIdx = chunkIndex + 1;
      if (nextIdx < this.chunks.length) {
        this.currentTime = this.chunks[nextIdx].startTime;
        void this.playSherpaChunk(nextIdx);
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
      void this.playSherpaChunk(this.getChunkIndexAt(clamped));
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
      void this.playSherpaChunk(this.getChunkIndexAt(this.currentTime));
    } else if (this.isPlaying) {
      this.cancelSpeech();
      this.spokenCueId = null;
      this.speakActiveCue(true);
    }
    this.emit();
  }

  private getChunkIndexAt(timeSec: number): number {
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i];
      if (timeSec >= c.startTime && timeSec < c.endTime) return i;
    }
    return Math.max(0, this.chunks.length - 1);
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
        const chunk = this.chunks[this.activeChunkIndex];
        if (
          chunk &&
          this.segmentAudioEl &&
          Number.isFinite(this.segmentAudioEl.duration) &&
          this.segmentAudioEl.duration > 0
        ) {
          const frac = Math.min(1, this.segmentAudioEl.currentTime / this.segmentAudioEl.duration);
          this.currentTime = chunk.startTime + frac * (chunk.endTime - chunk.startTime);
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
