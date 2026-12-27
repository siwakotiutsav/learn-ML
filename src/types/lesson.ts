export type LessonId = string;

export type LessonStage = 'intuition' | 'explore' | 'recall' | 'reinforce';

export type PlaybackSpeed = 0.75 | 1 | 1.25 | 1.5;

export type SandboxKind =
  | 'gradient-descent'
  | 'bias-variance'
  | 'attention-spotlight'
  | 'probability-bayes'
  | 'linear-geometry'
  | 'data-scaling'
  | 'decision-boundary'
  | 'evaluation-roc'
  | 'clustering-centroids'
  | 'rl-policy'
  | 'time-series'
  | 'ml-systems';

export interface CaptionCue {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
  highlights: string[];
  visualPhase: number;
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
  moduleNumber: number;
  moduleId: string;
  moduleTitle: string;
  title: string;
  subtitle: string;
  domain: string;
  analogyTitle: string;
  analogySummary: string;
  durationSeconds: number;
  sandboxKind: SandboxKind;
  videoUrl?: string;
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

export interface LessonSummary {
  id: LessonId;
  order: number;
  moduleNumber: number;
  moduleId: string;
  moduleTitle: string;
  title: string;
  subtitle: string;
  analogyTitle: string;
  durationSeconds: number;
  sandboxKind: SandboxKind;
  coreEquationLatex: string;
  flashcards: { id: string; question: string }[];
  quizzes: { id: string; question: string }[];
}

export interface CurriculumModule {
  moduleNumber: number;
  moduleId: string;
  title: string;
  lessons: LessonSummary[];
}

export interface CurriculumIndex {
  appName: string;
  totalModules: number;
  totalLessons: number;
  featuredIds: string[];
  modules: CurriculumModule[];
}

export interface MediaManifest {
  audio: string[];
  videos: string[];
}
