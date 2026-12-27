import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Compass,
  Download,
  LayoutGrid,
  Moon,
  Sun,
} from 'lucide-react';
import { STARTER_LESSONS, getLessonById } from './data/lessons';
import type {
  LessonId,
  LessonStage,
  ScenarioQuizQuestion,
  VisualFlashcard,
} from './types/lesson';
import {
  getDueReviewItems,
  getLessonMastery,
  loadSrsStore,
  markLessonStageComplete,
  recordSrsReview,
  type ReviewQuality,
  type SrsStore,
} from './lib/srs';
import { applyTheme, loadInitialTheme, type AppTheme } from './lib/theme';
import { LessonPlayer } from './components/player/LessonPlayer';
import { RELEASES_URL, ReviewDashboard } from './components/review/ReviewDashboard';

export function App() {
  const [theme, setTheme] = useState<AppTheme>(() => loadInitialTheme());
  const [srsStore, setSrsStore] = useState<SrsStore>(() => loadSrsStore());
  const [activeLessonId, setActiveLessonId] = useState<LessonId | null>(null);
  const [initialStage, setInitialStage] = useState<LessonStage>('intuition');

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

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
  const dueItems = getDueReviewItems(STARTER_LESSONS, srsStore);
  const nextDue = dueItems[0];

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--bg)', color: 'var(--fg)' }}>
      {/* Tablet & Desktop Persistent Navigation Rail */}
      <aside
        className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r p-5 lg:flex"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        <div className="space-y-6">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveLessonId(null)}
            className="flex items-center gap-3 text-left"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-editorial text-base font-bold"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg)',
                color: 'var(--fg)',
              }}
            >
              ML
            </span>
            <div className="min-w-0">
              <div className="truncate font-editorial text-base font-semibold leading-tight">
                Machine Learning
              </div>
              <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                by Utsav
              </div>
            </div>
          </button>

          {/* Primary Navigation */}
          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveLessonId(null)}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition"
              style={{
                backgroundColor: !activeLesson ? 'var(--surface-subtle)' : 'transparent',
                color: !activeLesson ? 'var(--fg)' : 'var(--fg-muted)',
              }}
            >
              <span className="inline-flex items-center gap-2.5">
                <LayoutGrid className="h-4 w-4" />
                Dashboard
              </span>
              {dueItems.length > 0 && (
                <span
                  className="rounded-full px-2 py-0.5 font-mono text-[11px]"
                  style={{ backgroundColor: 'var(--bg)', color: 'var(--fg-muted)' }}
                >
                  {dueItems.length}
                </span>
              )}
            </button>

            {nextDue && (
              <button
                type="button"
                onClick={() =>
                  handleOpenLesson(
                    nextDue.lessonId,
                    nextDue.kind === 'flashcard' ? 'recall' : 'reinforce',
                  )
                }
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition"
                style={{ color: 'var(--fg-muted)' }}
              >
                <Compass className="h-4 w-4" />
                Next Due Review
              </button>
            )}
          </nav>

          {/* Lesson Shortcuts */}
          <div className="space-y-1.5 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
            <div
              className="px-3 text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--fg-faint)' }}
            >
              Lessons
            </div>
            {STARTER_LESSONS.map((lesson) => {
              const isCurrent = activeLessonId === lesson.id;
              const mastery = getLessonMastery(lesson, srsStore);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => handleOpenLesson(lesson.id, 'intuition')}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition"
                  style={{
                    backgroundColor: isCurrent ? 'var(--surface-subtle)' : 'transparent',
                    color: isCurrent ? 'var(--fg)' : 'var(--fg-muted)',
                  }}
                >
                  <span className="truncate">
                    0{lesson.order}. {lesson.title}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] opacity-75">{mastery}%</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Rail Actions: Theme Toggle + Releases */}
        <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            onClick={toggleTheme}
            className="studio-btn-secondary flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold"
            aria-label="Toggle Pitch Black and Pure White theme"
          >
            <span className="inline-flex items-center gap-2">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === 'dark' ? 'Pure White Mode' : 'Pitch Black Mode'}
            </span>
          </button>

          <a
            href={RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition"
            style={{ color: 'var(--fg-muted)' }}
          >
            <Download className="h-3.5 w-3.5" />
            Installers &amp; Releases
          </a>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone & Compact Tablet Top Bar */}
        <header
          className="sticky top-0 z-30 flex items-center justify-between border-b px-4 py-3 lg:hidden"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <button
            type="button"
            onClick={() => setActiveLessonId(null)}
            className="flex items-center gap-2.5 text-left"
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border font-editorial text-sm font-bold"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface)' }}
            >
              ML
            </span>
            <span className="font-editorial text-base font-semibold">
              Machine Learning by Utsav
            </span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="studio-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold"
            aria-label="Toggle Pitch Black and Pure White theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === 'dark' ? 'White' : 'Black'}</span>
          </button>
        </header>

        <main className="flex-1 px-4 pt-5 sm:px-6 lg:px-8 lg:pt-8">
          <AnimatePresence mode="wait">
            {activeLesson ? (
              <motion.div
                key={`lesson-${activeLesson.id}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22 }}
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
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22 }}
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

        {/* Touch-Friendly Mobile / Portrait-Tablet Bottom Navigation Bar */}
        <nav
          aria-label="Mobile Navigation"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t px-2 py-1.5 lg:hidden"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg)',
            paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveLessonId(null)}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium"
            style={{ color: !activeLesson ? 'var(--fg)' : 'var(--fg-muted)' }}
          >
            <LayoutGrid className="h-4 w-4" />
            Home
          </button>

          <button
            type="button"
            onClick={() => handleOpenLesson(activeLessonId ?? 'gradient-descent', 'intuition')}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium"
            style={{ color: activeLesson ? 'var(--fg)' : 'var(--fg-muted)' }}
          >
            <BookOpen className="h-4 w-4" />
            Lesson
          </button>

          <button
            type="button"
            onClick={() =>
              handleOpenLesson(
                nextDue?.lessonId ?? 'gradient-descent',
                nextDue?.kind === 'flashcard' ? 'recall' : 'reinforce',
              )
            }
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium"
            style={{ color: 'var(--fg-muted)' }}
          >
            <Compass className="h-4 w-4" />
            Review ({dueItems.length})
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium"
            style={{ color: 'var(--fg-muted)' }}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === 'dark' ? 'White' : 'Black'}
          </button>
        </nav>
      </div>
    </div>
  );
}

export default App;
