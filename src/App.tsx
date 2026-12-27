import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Compass,
  Download,
  LayoutGrid,
  Moon,
  Sun,
} from 'lucide-react';
import type {
  CurriculumIndex,
  Lesson,
  LessonId,
  LessonStage,
  MediaManifest,
  ScenarioQuizQuestion,
  VisualFlashcard,
} from './types/lesson';
import {
  flattenLessons,
  loadCurriculumIndex,
  loadLessonById,
  loadMediaManifest,
} from './lib/curriculum';
import {
  getDueReviewItems,
  getModuleMastery,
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
  const [curriculum, setCurriculum] = useState<CurriculumIndex | null>(null);
  const [mediaManifest, setMediaManifest] = useState<MediaManifest>({ audio: [], videos: [] });
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedModuleNumber, setSelectedModuleNumber] = useState<number | null>(null);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [loadingLesson, setLoadingLesson] = useState<boolean>(false);
  const [initialStage, setInitialStage] = useState<LessonStage>('intuition');

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadCurriculumIndex(), loadMediaManifest()])
      .then(([idx, media]) => {
        if (cancelled) return;
        setCurriculum(idx);
        setMediaManifest(media);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load curriculum.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleOpenLesson = useCallback((id: LessonId, stage: LessonStage = 'intuition') => {
    setLoadingLesson(true);
    setInitialStage(stage);
    loadLessonById(id)
      .then((lesson) => {
        setActiveLesson(lesson);
        setLoadingLesson(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch((err: unknown) => {
        setLoadError(err instanceof Error ? err.message : `Unable to open lesson ${id}`);
        setLoadingLesson(false);
      });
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
      if (!activeLesson) return;
      setSrsStore((prev) => markLessonStageComplete(prev, activeLesson.id, stage));
    },
    [activeLesson],
  );

  const allLessons = useMemo(
    () => (curriculum ? flattenLessons(curriculum) : []),
    [curriculum],
  );
  const dueItems = useMemo(
    () => getDueReviewItems(allLessons, srsStore),
    [allLessons, srsStore],
  );
  const nextDue = dueItems[0];

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--bg)', color: 'var(--fg)' }}>
      {/* Tablet & Desktop Persistent Navigation Rail */}
      <aside
        className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r p-4 lg:flex"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <button
            type="button"
            onClick={() => {
              setActiveLesson(null);
              setSelectedModuleNumber(null);
            }}
            className="flex items-center gap-3 px-1 text-left"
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

          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setActiveLesson(null);
                setSelectedModuleNumber(null);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition"
              style={{
                backgroundColor: !activeLesson && selectedModuleNumber === null ? 'var(--surface-subtle)' : 'transparent',
                color: !activeLesson && selectedModuleNumber === null ? 'var(--fg)' : 'var(--fg-muted)',
              }}
            >
              <span className="inline-flex items-center gap-2.5">
                <LayoutGrid className="h-4 w-4" />
                Dashboard
              </span>
              {curriculum && (
                <span
                  className="rounded-full px-2 py-0.5 font-mono text-[11px]"
                  style={{ backgroundColor: 'var(--bg)', color: 'var(--fg-muted)' }}
                >
                  {curriculum.totalLessons}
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
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition"
                style={{ color: 'var(--fg-muted)' }}
              >
                <Compass className="h-4 w-4" />
                Next Due Review
              </button>
            )}
          </nav>

          {/* All 13 Curriculum Modules */}
          {curriculum && (
            <div className="flex min-h-0 flex-1 flex-col border-t pt-3" style={{ borderColor: 'var(--border)' }}>
              <div
                className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--fg-faint)' }}
              >
                13 Modules
              </div>
              <div className="flex-1 space-y-0.5 overflow-y-auto pr-1">
                {curriculum.modules.map((mod) => {
                  const isActive =
                    (!activeLesson && selectedModuleNumber === mod.moduleNumber) ||
                    activeLesson?.moduleNumber === mod.moduleNumber;
                  const modMastery = getModuleMastery(mod.lessons, srsStore);
                  return (
                    <button
                      key={mod.moduleId}
                      type="button"
                      onClick={() => {
                        setActiveLesson(null);
                        setSelectedModuleNumber(mod.moduleNumber);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition"
                      style={{
                        backgroundColor: isActive ? 'var(--surface-subtle)' : 'transparent',
                        color: isActive ? 'var(--fg)' : 'var(--fg-muted)',
                      }}
                    >
                      <span className="truncate">
                        {String(mod.moduleNumber).padStart(2, '0')}. {mod.title}
                      </span>
                      <span className="shrink-0 font-mono text-[10.5px] opacity-75">
                        {modMastery > 0 ? `${modMastery}%` : mod.lessons.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Rail Actions */}
        <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            onClick={toggleTheme}
            className="studio-btn-secondary flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold"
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
            className="flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition"
            style={{ color: 'var(--fg-muted)' }}
          >
            <Download className="h-3.5 w-3.5" />
            Installers &amp; Releases
          </a>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone & Portrait Tablet Header */}
        <header
          className="sticky top-0 z-30 flex items-center justify-between border-b px-4 py-3 lg:hidden"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <button
            type="button"
            onClick={() => setActiveLesson(null)}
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
          {loadError ? (
            <div className="studio-card mx-auto max-w-lg rounded-2xl p-6 text-center">
              <p className="text-sm font-semibold" style={{ color: 'var(--danger)' }}>
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="studio-btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Reload Studio
              </button>
            </div>
          ) : !curriculum || loadingLesson ? (
            <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-3 text-center">
              <div
                className="h-6 w-6 animate-spin rounded-full border-2 border-t-transparent"
                style={{ borderColor: 'var(--border-strong)', borderTopColor: 'var(--fg)' }}
              />
              <p className="text-xs font-medium" style={{ color: 'var(--fg-muted)' }}>
                {loadingLesson ? 'Loading intuition studio...' : 'Loading 13-module curriculum...'}
              </p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {activeLesson ? (
                <motion.div
                  key={`lesson-${activeLesson.id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <LessonPlayer
                    lesson={activeLesson}
                    mediaManifest={mediaManifest}
                    initialStage={initialStage}
                    srsStore={srsStore}
                    onRateFlashcard={handleRateFlashcard}
                    onRecordQuiz={handleRecordQuiz}
                    onCompleteStage={handleCompleteStage}
                    onBackToDashboard={() => setActiveLesson(null)}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="dashboard"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <ReviewDashboard
                    curriculum={curriculum}
                    selectedModuleNumber={selectedModuleNumber}
                    onSelectModuleNumber={setSelectedModuleNumber}
                    srsStore={srsStore}
                    onOpenLesson={handleOpenLesson}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </main>

        {/* Mobile & Portrait Tablet Bottom Bar */}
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
            onClick={() => setActiveLesson(null)}
            className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium"
            style={{ color: !activeLesson ? 'var(--fg)' : 'var(--fg-muted)' }}
          >
            <LayoutGrid className="h-4 w-4" />
            Home
          </button>

          <button
            type="button"
            onClick={() => handleOpenLesson(activeLesson?.id ?? 'gradient-descent', 'intuition')}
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
            Review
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
