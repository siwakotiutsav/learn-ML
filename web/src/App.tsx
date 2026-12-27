import { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AudioWaveform, LayoutGrid } from 'lucide-react';
import { STARTER_LESSONS, getLessonById } from './data/lessons';
import type {
  LessonId,
  LessonStage,
  ScenarioQuizQuestion,
  VisualFlashcard,
} from './types/lesson';
import {
  loadSrsStore,
  markLessonStageComplete,
  recordSrsReview,
  type ReviewQuality,
  type SrsStore,
} from './lib/srs';
import { LessonPlayer } from './components/player/LessonPlayer';
import { ReviewDashboard } from './components/review/ReviewDashboard';

export function App() {
  const [srsStore, setSrsStore] = useState<SrsStore>(() => loadSrsStore());
  const [activeLessonId, setActiveLessonId] = useState<LessonId | null>(null);
  const [initialStage, setInitialStage] = useState<LessonStage>('intuition');

  const handleOpenLesson = useCallback((id: LessonId, stage: LessonStage = 'intuition') => {
    setActiveLessonId(id);
    setInitialStage(stage);
  }, []);

  const handleRateFlashcard = useCallback((card: VisualFlashcard, quality: ReviewQuality) => {
    setSrsStore((prev) =>
      recordSrsReview(prev, {
        id: card.id,
        lessonId: card.lessonId,
        kind: 'flashcard',
        quality,
      }),
    );
  }, []);

  const handleRecordQuiz = useCallback((q: ScenarioQuizQuestion, quality: ReviewQuality) => {
    setSrsStore((prev) =>
      recordSrsReview(prev, {
        id: q.id,
        lessonId: q.lessonId,
        kind: 'quiz',
        quality,
      }),
    );
  }, []);

  const handleCompleteStage = useCallback(
    (stage: LessonStage) => {
      if (!activeLessonId) return;
      setSrsStore((prev) => markLessonStageComplete(prev, activeLessonId, stage));
    },
    [activeLessonId],
  );

  const activeLesson = activeLessonId ? getLessonById(activeLessonId) : null;

  return (
    <div className="studio-backdrop min-h-screen text-slate-100">
      {/* Minimal Glassmorphic Top Studio Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-[#0B0F19]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveLessonId(null)}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#00F0FF] via-[#8B5CF6] to-[#10B981] text-slate-950 shadow-lg shadow-cyan-500/20">
              <AudioWaveform className="h-5 w-5" />
            </span>
            <div>
              <div className="font-display text-sm font-bold tracking-tight text-white sm:text-base">
                learn ml<span className="text-cyan-400">.app</span>
              </div>
              <div className="text-[11px] text-slate-400">
                Visual ML Intuition Studio
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {activeLesson && (
              <button
                type="button"
                onClick={() => setActiveLessonId(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Review Dashboard
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="px-4 pt-6 sm:px-6 sm:pt-8">
        <AnimatePresence mode="wait">
          {activeLesson ? (
            <motion.div
              key={`lesson-${activeLesson.id}-${initialStage}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              <LessonPlayer
                lesson={activeLesson}
                initialStage={initialStage}
                srsStore={srsStore}
                onRateFlashcard={handleRateFlashcard}
                onRecordQuiz={handleRecordQuiz}
                onCompleteStage={handleCompleteStage}
                onBackToDashboard={() => setActiveLessonId(null)}
              />
            </motion.div>
          ) : (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
            >
              <ReviewDashboard
                lessons={STARTER_LESSONS}
                srsStore={srsStore}
                onOpenLesson={handleOpenLesson}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

export default App;
