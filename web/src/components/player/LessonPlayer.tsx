import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Headphones,
  Layers,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type {
  Lesson,
  LessonStage,
  ScenarioQuizQuestion,
  VisualFlashcard,
} from '../../types/lesson';
import {
  getLessonMastery,
  type ReviewQuality,
  type SrsStore,
} from '../../lib/srs';
import { MathFormula } from '../ui/MathFormula';
import { InteractiveVisual } from '../visuals/InteractiveVisual';
import { VisualFlashcards } from '../review/VisualFlashcards';
import { ScenarioQuiz } from '../review/ScenarioQuiz';
import { HybridMediaStage, type SmartReplayRequest } from './HybridMediaStage';

interface LessonPlayerProps {
  lesson: Lesson;
  initialStage?: LessonStage;
  srsStore: SrsStore;
  onRateFlashcard: (card: VisualFlashcard, quality: ReviewQuality) => void;
  onRecordQuiz: (q: ScenarioQuizQuestion, quality: ReviewQuality) => void;
  onCompleteStage: (stage: LessonStage) => void;
  onBackToDashboard: () => void;
}

const STAGES: { id: LessonStage; step: number; label: string; icon: typeof Headphones }[] = [
  { id: 'intuition', step: 1, label: 'Intuition', icon: Headphones },
  { id: 'explore', step: 2, label: 'Explore', icon: SlidersHorizontal },
  { id: 'recall', step: 3, label: 'Active Recall', icon: Layers },
  { id: 'reinforce', step: 4, label: 'Reinforce', icon: Compass },
];

export function LessonPlayer({
  lesson,
  initialStage = 'intuition',
  srsStore,
  onRateFlashcard,
  onRecordQuiz,
  onCompleteStage,
  onBackToDashboard,
}: LessonPlayerProps) {
  const [stage, setStage] = useState<LessonStage>(initialStage);
  const [smartReplay, setSmartReplay] = useState<SmartReplayRequest | null>(null);

  const mastery = getLessonMastery(lesson, srsStore);
  const completedStages = srsStore.completedStages[lesson.id] ?? [];

  const goStage = (next: LessonStage) => {
    if (next !== 'intuition') setSmartReplay(null);
    setStage(next);
  };

  const handleSmartReplay = (q: ScenarioQuizQuestion) => {
    setSmartReplay({
      startTime: q.replayStart,
      endTime: q.replayEnd,
      label: q.replayLabel,
      nonce: Date.now(),
    });
    setStage('intuition');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      {/* Studio Lesson Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/75 text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
            aria-label="Back to Review Dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 text-xs text-cyan-300">
              <span className="font-semibold tracking-wider uppercase">{lesson.domain}</span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-400">Analogy: {lesson.analogyTitle}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {lesson.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-800/80 bg-slate-900/70 px-3.5 py-2">
          <div className="text-right">
            <div className="text-[11px] text-slate-400">Concept Mastery</div>
            <div className="text-sm font-bold text-emerald-300">{mastery}%</div>
          </div>
          <div className="h-2.5 w-20 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00F0FF] to-[#10B981] transition-all duration-500"
              style={{ width: `${Math.max(6, mastery)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 4-Stage Learning Loop Navigation Pill Bar */}
      <nav
        aria-label="Lesson Stages"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {STAGES.map((s) => {
          const Icon = s.icon;
          const active = stage === s.id;
          const done = completedStages.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => goStage(s.id)}
              className={`group relative flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left transition ${
                active
                  ? 'border-cyan-400/55 bg-cyan-500/14 text-white shadow-[0_0_24px_rgba(0,240,255,0.12)]'
                  : 'border-slate-800/90 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                  active
                    ? 'bg-gradient-to-br from-[#00F0FF] to-[#8B5CF6] text-slate-950'
                    : done
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-wider uppercase opacity-70">
                  Stage {s.step}
                </div>
                <div className="truncate text-xs font-bold sm:text-sm">{s.label}</div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Animated Stage Content */}
      <AnimatePresence mode="wait">
        {stage === 'intuition' && (
          <motion.section
            key="stage-intuition"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.28 }}
            className="space-y-5"
          >
            <HybridMediaStage
              lesson={lesson}
              smartReplay={smartReplay}
              onClearSmartReplay={() => {
                setSmartReplay(null);
                setStage('reinforce');
              }}
              onNarrationComplete={() => onCompleteStage('intuition')}
              onJumpToExplore={() => {
                onCompleteStage('intuition');
                goStage('explore');
              }}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onCompleteStage('intuition');
                  goStage('explore');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110"
              >
                Next: Explore Interactive Sandbox
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.section>
        )}

        {stage === 'explore' && (
          <motion.section
            key="stage-explore"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.28 }}
            className="space-y-5"
          >
            <div className="glass-panel space-y-5 rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-violet-300 uppercase">
                    <Sparkles className="h-3.5 w-3.5" />
                    Stage 2 • Interactive Geometric Sandbox
                  </span>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    {lesson.sandbox.title}
                  </h2>
                  <p className="mt-1 max-w-2xl text-sm text-slate-400">
                    {lesson.sandbox.objective}
                  </p>
                </div>

                <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-4 py-2.5 text-center">
                  <div className="mb-1 text-[10px] font-semibold tracking-wider text-violet-300 uppercase">
                    {lesson.coreEquation.label}
                  </div>
                  <MathFormula latex={lesson.coreEquation.latex} />
                </div>
              </div>

              <InteractiveVisual
                lessonId={lesson.id}
                mode="sandbox"
                visualPhase={3}
              />

              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/8 px-4 py-3 text-xs leading-relaxed text-emerald-100">
                <strong className="text-emerald-300">Geometric Insight: </strong>
                {lesson.sandbox.keyInsight}
              </div>
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => goStage('intuition')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-sm font-medium text-slate-300 hover:border-slate-500 hover:text-white"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Narration
              </button>
              <button
                type="button"
                onClick={() => {
                  onCompleteStage('explore');
                  goStage('recall');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 hover:brightness-110"
              >
                Next: Active Recall Cards
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.section>
        )}

        {stage === 'recall' && (
          <motion.section
            key="stage-recall"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.28 }}
          >
            <VisualFlashcards
              flashcards={lesson.flashcards}
              srsStore={srsStore}
              onRateCard={onRateFlashcard}
              onCompleteStage={() => {
                onCompleteStage('recall');
                goStage('reinforce');
              }}
            />
          </motion.section>
        )}

        {stage === 'reinforce' && (
          <motion.section
            key="stage-reinforce"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.28 }}
          >
            <ScenarioQuiz
              questions={lesson.quiz}
              srsStore={srsStore}
              onRecordAnswer={onRecordQuiz}
              onSmartReplay={handleSmartReplay}
              onFinishLesson={() => {
                onCompleteStage('reinforce');
                onBackToDashboard();
              }}
            />
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
