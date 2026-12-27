import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Headphones,
  Layers,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  Lesson,
  LessonStage,
  MediaManifest,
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
  mediaManifest: MediaManifest;
  initialStage?: LessonStage;
  srsStore: SrsStore;
  onRateFlashcard: (card: VisualFlashcard, quality: ReviewQuality) => void;
  onRecordQuiz: (q: ScenarioQuizQuestion, quality: ReviewQuality) => void;
  onCompleteStage: (stage: LessonStage) => void;
  onBackToDashboard: () => void;
}

const STAGES: { id: LessonStage; step: number; label: string; icon: typeof Headphones }[] = [
  { id: 'intuition', step: 1, label: 'Listen & Watch', icon: Headphones },
  { id: 'explore', step: 2, label: 'Explore', icon: SlidersHorizontal },
  { id: 'recall', step: 3, label: 'Active Recall', icon: Layers },
  { id: 'reinforce', step: 4, label: 'Reinforce', icon: Compass },
];

export function LessonPlayer({
  lesson,
  mediaManifest,
  initialStage = 'intuition',
  srsStore,
  onRateFlashcard,
  onRecordQuiz,
  onCompleteStage,
  onBackToDashboard,
}: LessonPlayerProps) {
  const [stage, setStage] = useState<LessonStage>(initialStage);
  const [smartReplay, setSmartReplay] = useState<SmartReplayRequest | null>(null);

  useEffect(() => {
    setStage(initialStage);
    setSmartReplay(null);
  }, [lesson.id, initialStage]);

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
    <div className="mx-auto max-w-6xl space-y-5 pb-24 lg:pb-12">
      {/* Lesson Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="studio-btn-secondary inline-flex h-10 w-10 items-center justify-center rounded-xl"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="text-xs font-medium" style={{ color: 'var(--fg-muted)' }}>
              {lesson.domain} · {lesson.analogyTitle}
            </div>
            <h1 className="text-2xl font-semibold sm:text-3xl">{lesson.title}</h1>
          </div>
        </div>

        <div
          className="flex items-center gap-3 rounded-xl border px-3.5 py-2"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <div className="text-right">
            <div className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
              Mastery
            </div>
            <div className="font-mono text-sm font-semibold">{mastery}%</div>
          </div>
          <div
            className="h-2 w-20 overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--ring-track)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.max(4, mastery)}%`,
                backgroundColor: mastery >= 75 ? 'var(--ok)' : 'var(--accent)',
              }}
            />
          </div>
        </div>
      </div>

      {/* 4-Stage Learning Loop Navigation */}
      <nav aria-label="Lesson Stages" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STAGES.map((s) => {
          const Icon = s.icon;
          const active = stage === s.id;
          const done = completedStages.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => goStage(s.id)}
              className="flex min-h-[54px] items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition"
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border)',
                backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                color: active ? 'var(--accent-fg)' : 'var(--fg)',
              }}
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: active
                    ? 'rgba(128,128,128,0.18)'
                    : done
                      ? 'var(--ok-soft)'
                      : 'var(--surface-subtle)',
                  color: active ? 'var(--accent-fg)' : done ? 'var(--ok)' : 'var(--fg-muted)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold tracking-wider uppercase opacity-70">
                  Stage {s.step}
                </div>
                <div className="truncate text-xs font-semibold sm:text-sm">{s.label}</div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Stage Body */}
      <AnimatePresence mode="wait">
        {stage === 'intuition' && (
          <motion.section
            key="stage-intuition"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
            <HybridMediaStage
              lesson={lesson}
              mediaManifest={mediaManifest}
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
                className="studio-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                Next: Explore Sandbox
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.section>
        )}

        {stage === 'explore' && (
          <motion.section
            key="stage-explore"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
            <div className="studio-card space-y-5 rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <span
                    className="text-[11px] font-semibold tracking-wider uppercase"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    Stage 2 · Interactive Geometric Sandbox
                  </span>
                  <h2 className="mt-1 text-xl font-semibold sm:text-2xl">
                    {lesson.sandbox.title}
                  </h2>
                  <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
                    {lesson.sandbox.objective}
                  </p>
                </div>

                <div
                  className="rounded-xl border px-4 py-2.5 text-center"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                >
                  <div
                    className="mb-1 text-[10px] font-semibold tracking-wider uppercase"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    {lesson.coreEquation.label}
                  </div>
                  <MathFormula latex={lesson.coreEquation.latex} />
                </div>
              </div>

              <InteractiveVisual sandboxKind={lesson.sandboxKind} mode="sandbox" visualPhase={3} />

              <div
                className="rounded-xl border px-4 py-3 text-xs leading-relaxed"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface-elevated)',
                  color: 'var(--fg-muted)',
                }}
              >
                <strong style={{ color: 'var(--fg)' }}>Key Observation: </strong>
                {lesson.sandbox.keyInsight}
              </div>
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => goStage('intuition')}
                className="studio-btn-secondary inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium"
              >
                <ArrowLeft className="h-4 w-4" />
                Listen &amp; Watch
              </button>
              <button
                type="button"
                onClick={() => {
                  onCompleteStage('explore');
                  goStage('recall');
                }}
                className="studio-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold"
              >
                Next: Active Recall
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </motion.section>
        )}

        {stage === 'recall' && (
          <motion.section
            key="stage-recall"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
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
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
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
