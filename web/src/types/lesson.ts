export type LessonId =
  | 'gradient-descent'
  | 'bias-variance'
  | 'attention-transformers';

export type LessonStage = 'intuition' | 'explore' | 'recall' | 'reinforce';

export type PlaybackSpeed = 0.75 | 1 | 1.25 | 1.5;

export interface CaptionCue {
  id: string;
  startTime: number; // seconds
  endTime: number; // seconds
  text: string;
  /** Key intuition terms highlighted in glowing cyan/amber karaoke style */
  highlights: string[];
  /** Syncs the live InteractiveVisual animation phase (0..3) to narration */
  visualPhase: number;
  /** Optional subtle KaTeX formula overlay synced to this moment */
  equationLatex?: string;
}

export interface VisualFlashcard {
  id: string;
  lessonId: LessonId;
  frontQuestion: string;
  promptHint: string;
  backTakeaway: string;
  analogyCue: string;
  equationLatex?: string;
  diagramType:
    | 'valley-slope'
    | 'step-size-bounce'
    | 'archery-quadrant'
    | 'u-curve-complexity'
    | 'spotlight-qkv'
    | 'softmax-temperature';
}

export interface ScenarioQuizQuestion {
  id: string;
  lessonId: LessonId;
  scenario: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  equationLatex?: string;
  /** Exact audio timestamp window for Smart Replay when answered incorrectly */
  replayStart: number;
  replayEnd: number;
  replayLabel: string;
}

export interface LessonSandboxConfig {
  title: string;
  objective: string;
  interactionHint: string;
  keyInsight: string;
}

export interface Lesson {
  id: LessonId;
  order: number;
  title: string;
  subtitle: string;
  domain: string;
  analogyTitle: string;
  analogySummary: string;
  durationSeconds: number;
  accentHex: string;
  secondaryHex: string;
  /** Optional prebuilt Manim or NotebookLM MP4 path under public/videos/ */
  videoUrl?: string;
  /** Pre-generated Sherpa-ONNX narration audio path under public/audio/ */
  audioUrl: string;
  coreEquation: {
    label: string;
    latex: string;
    caption: string;
  };
  captions: CaptionCue[];
  sandbox: LessonSandboxConfig;
  flashcards: VisualFlashcard[];
  quiz: ScenarioQuizQuestion[];
}
