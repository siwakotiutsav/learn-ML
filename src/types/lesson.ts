export type LessonId = string;

export type LessonStage = 'intuition' | 'explore' | 'python' | 'recall' | 'reinforce';

export type PlaybackSpeed = 0.75 | 1 | 1.25 | 1.5;

export type QuizDifficulty = 'foundational' | 'intermediate' | 'advanced';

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
  | 'ml-systems'
  | 'vector-dot-product'
  | 'matrix-transform'
  | 'softmax-explorer'
  | 'embeddings-tokenizer'
  | 'rnn-bottleneck'
  | 'scaled-attention'
  | 'multi-head-attention'
  | 'positional-encoding'
  | 'transformer-block';

export interface CaptionCue {
  id: string;
  label?: string;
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
  difficulty: QuizDifficulty;
  errorTag: string;
  scenario: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  wrongOptionExplanations?: Record<string, string>;
  equationLatex?: string;
  replayStart: number;
  replayEnd: number;
  replayLabel: string;
}

export interface PythonQuizQuestion {
  id: string;
  lessonId: LessonId;
  kind: 'spot-bug' | 'predict-output' | 'complete-expression';
  title: string;
  codeSnippet: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  wrongOptionExplanations?: Record<string, string>;
  errorTag: string;
}

export interface PythonLessonLab {
  title: string;
  intuitionBridge: string;
  libraryBadge: string;
  code: string;
  expectedOutput: string;
  whyItWorks: string[];
  quiz: PythonQuizQuestion[];
}

export interface LessonSandboxConfig {
  title: string;
  objective: string;
  interactionHint: string;
  keyInsight: string;
}

export interface Lesson {
  id: LessonId;
  orderIndex: number;
  order: number;
  stageNumber: number;
  stageId: string;
  stageTitle: string;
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
  prerequisites: LessonId[];
  videoUrl?: string;
  audioUrl: string;
  coreEquation: {
    label: string;
    latex: string;
    caption: string;
  };
  captions: CaptionCue[];
  sandbox: LessonSandboxConfig;
  pythonLab?: PythonLessonLab;
  flashcards: VisualFlashcard[];
  quiz: ScenarioQuizQuestion[];
}

export interface LessonSummary {
  id: LessonId;
  orderIndex: number;
  order: number;
  stageNumber: number;
  stageId: string;
  stageTitle: string;
  moduleNumber: number;
  moduleId: string;
  moduleTitle: string;
  title: string;
  subtitle: string;
  analogyTitle: string;
  durationSeconds: number;
  sandboxKind: SandboxKind;
  prerequisites: LessonId[];
  hasPythonLab?: boolean;
  coreEquationLatex: string;
  flashcards: { id: string; question: string }[];
  quizzes: {
    id: string;
    question: string;
    difficulty?: QuizDifficulty;
    errorTag?: string;
  }[];
}

export interface CurriculumStage {
  stageNumber: number;
  stageId: string;
  title: string;
  description: string;
  lessons: LessonSummary[];
}

export interface CurriculumIndex {
  appName: string;
  totalStages: number;
  totalLessons: number;
  featuredIds: string[];
  stages: CurriculumStage[];
}

export interface MediaManifest {
  audio: string[];
  videos: string[];
}
