import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Clock,
  Compass,
  Download,
  Layers,
  Play,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  CurriculumIndex,
  LessonId,
  LessonStage,
  LessonSummary,
} from '../../types/lesson';
import {
  getDueReviewItems,
  getLessonMastery,
  getOverallMastery,
  type SrsStore,
} from '../../lib/srs';
import { flattenLessons } from '../../lib/curriculum';
import { MathFormula } from '../ui/MathFormula';

export const RELEASES_URL = 'https://github.com/siwakotiutsav/learn-ML/releases/latest';

interface ReviewDashboardProps {
  curriculum: CurriculumIndex;
  selectedModuleNumber: number | null;
  onSelectModuleNumber: (mod: number | null) => void;
  srsStore: SrsStore;
  onOpenLesson: (lessonId: LessonId, stage?: LessonStage) => void;
}

function MasteryRing({
  percent,
  size = 56,
  stroke = 4.5,
}: {
  percent: number;
  size?: number;
  stroke?: number;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset =
    circumference - (Math.max(0, Math.min(100, percent)) / 100) * circumference;

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--ring-track)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={percent >= 75 ? 'var(--ok)' : 'var(--fg)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-semibold">{percent}%</span>
    </div>
  );
}

export function ReviewDashboard({
  curriculum,
  selectedModuleNumber,
  onSelectModuleNumber,
  srsStore,
  onOpenLesson,
}: ReviewDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const allLessons = useMemo(() => flattenLessons(curriculum), [curriculum]);
  const overallMastery = useMemo(
    () => getOverallMastery(allLessons, srsStore),
    [allLessons, srsStore],
  );
  const dueItems = useMemo(
    () => getDueReviewItems(allLessons, srsStore),
    [allLessons, srsStore],
  );
  const reviewedDueCount = dueItems.filter((d) => !d.isNew).length;

  const featuredLessons = useMemo(() => {
    const byId = new Map(allLessons.map((l) => [l.id, l]));
    return curriculum.featuredIds
      .map((id) => byId.get(id))
      .filter((x): x is LessonSummary => Boolean(x));
  }, [allLessons, curriculum.featuredIds]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return curriculum.modules
      .filter((m) => selectedModuleNumber === null || m.moduleNumber === selectedModuleNumber)
      .map((m) => ({
        ...m,
        lessons: q
          ? m.lessons.filter(
              (l) =>
                l.title.toLowerCase().includes(q) ||
                l.subtitle.toLowerCase().includes(q) ||
                l.analogyTitle.toLowerCase().includes(q) ||
                m.title.toLowerCase().includes(q),
            )
          : m.lessons,
      }))
      .filter((m) => m.lessons.length > 0);
  }, [curriculum.modules, selectedModuleNumber, searchQuery]);

  const visibleCount = filteredModules.reduce((acc, m) => acc + m.lessons.length, 0);
  const reviewQueue = dueItems.slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-24 lg:pb-12">
      {/* Editorial Minimal Header */}
      <section className="studio-card rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2">
            <div
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--fg-muted)' }}
            >
              Machine Learning by Utsav · {curriculum.totalModules} Modules · {curriculum.totalLessons} Lessons
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Visual intuition and spoken geometry for machine learning.
            </h1>
            <p className="text-sm leading-relaxed sm:text-base" style={{ color: 'var(--fg-muted)' }}>
              Listen to concise physical analogies synced with live mathematical sandboxes, recall key principles visually, and reinforce mastery with local SM-2 spaced repetition.
            </p>
          </div>

          <div
            className="flex items-center gap-4 rounded-xl border px-5 py-4"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
          >
            <MasteryRing percent={overallMastery} size={74} stroke={5.5} />
            <div>
              <div
                className="text-[11px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--fg-muted)' }}
              >
                Curriculum Mastery
              </div>
              <div className="mt-0.5 text-lg font-semibold">
                {curriculum.totalLessons} Lessons
              </div>
              <div className="text-xs" style={{ color: 'var(--fg-faint)' }}>
                {reviewedDueCount > 0
                  ? `${reviewedDueCount} scheduled SM-2 reviews`
                  : `${dueItems.length} cards ready to explore`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Core Intuition Studios */}
      {!searchQuery && selectedModuleNumber === null && featuredLessons.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Featured Intuition Studios</h2>
              <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                Start here for flagship interactive geometric walkthroughs
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {featuredLessons.map((lesson) => {
              const mastery = getLessonMastery(lesson, srsStore);
              return (
                <article
                  key={lesson.id}
                  className="studio-card studio-card-interactive flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div
                          className="text-[11px] font-semibold tracking-wider uppercase"
                          style={{ color: 'var(--fg-muted)' }}
                        >
                          {lesson.analogyTitle}
                        </div>
                        <h3 className="mt-1 text-lg font-semibold">{lesson.title}</h3>
                      </div>
                      <MasteryRing percent={mastery} size={46} stroke={4} />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                      {lesson.subtitle}
                    </p>
                    <div
                      className="mt-3 overflow-x-auto rounded-lg border px-2.5 py-2 text-center"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                    >
                      <MathFormula latex={lesson.coreEquationLatex} className="text-xs" />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson.id, 'intuition')}
                      className="studio-btn-primary inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Listen
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson.id, 'explore')}
                      className="studio-btn-secondary inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Sandbox
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Adaptive Two-Pane Layout: Full 13-Module Curriculum + Today's Review Queue */}
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr] xl:items-start">
        {/* Left Pane: Search + Module Filter + Complete 170-Lesson Map */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Full Curriculum ({visibleCount})</h2>
              <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                All {curriculum.totalModules} modules migrated to the 4-stage intuition loop
              </p>
            </div>

            {/* Instant Search */}
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                style={{ color: 'var(--fg-faint)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search all 170 lessons..."
                aria-label="Search lessons"
                className="w-full rounded-xl border py-2 pr-8 pl-9 text-xs outline-none transition"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: 'var(--fg)',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2"
                  style={{ color: 'var(--fg-muted)' }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Module Filter Chips */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onSelectModuleNumber(null)}
              className="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
              style={{
                borderColor: selectedModuleNumber === null ? 'var(--accent)' : 'var(--border)',
                backgroundColor: selectedModuleNumber === null ? 'var(--accent)' : 'var(--surface)',
                color: selectedModuleNumber === null ? 'var(--accent-fg)' : 'var(--fg-muted)',
              }}
            >
              All ({curriculum.totalLessons})
            </button>
            {curriculum.modules.map((m) => {
              const active = selectedModuleNumber === m.moduleNumber;
              return (
                <button
                  key={m.moduleId}
                  type="button"
                  onClick={() => onSelectModuleNumber(active ? null : m.moduleNumber)}
                  className="shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                    color: active ? 'var(--accent-fg)' : 'var(--fg-muted)',
                  }}
                >
                  {String(m.moduleNumber).padStart(2, '0')}. {m.title} ({m.lessons.length})
                </button>
              );
            })}
          </div>

          {/* Module Groups & Lesson Rows */}
          {filteredModules.length === 0 ? (
            <div className="studio-card rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--fg-muted)' }}>
              No lessons match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="space-y-5">
              {filteredModules.map((mod) => (
                <div key={mod.moduleId} className="space-y-2.5">
                  <div className="flex items-baseline justify-between border-b pb-1.5" style={{ borderColor: 'var(--border)' }}>
                    <h3 className="text-base font-semibold">
                      Module {String(mod.moduleNumber).padStart(2, '0')} · {mod.title}
                    </h3>
                    <span className="font-mono text-xs" style={{ color: 'var(--fg-faint)' }}>
                      {mod.lessons.length} lessons
                    </span>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {mod.lessons.map((lesson) => {
                      const mastery = getLessonMastery(lesson, srsStore);
                      const completedStages = srsStore.completedStages[lesson.id] ?? [];
                      return (
                        <article
                          key={lesson.id}
                          className="studio-card studio-card-interactive flex flex-col justify-between rounded-xl p-4"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <div className="text-[10.5px] font-medium" style={{ color: 'var(--fg-faint)' }}>
                                  {lesson.analogyTitle}
                                </div>
                                <h4 className="mt-0.5 text-sm font-semibold leading-snug">
                                  {lesson.title}
                                </h4>
                              </div>
                              <MasteryRing percent={mastery} size={42} stroke={3.5} />
                            </div>
                            <p className="mt-1.5 line-clamp-2 text-xs" style={{ color: 'var(--fg-muted)' }}>
                              {lesson.subtitle}
                            </p>
                          </div>

                          <div
                            className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--fg-faint)' }}>
                              <Clock className="h-3 w-3" />
                              {Math.ceil(lesson.durationSeconds / 60)}m · {completedStages.length}/4 stages
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenLesson(lesson.id, 'explore')}
                                className="studio-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                              >
                                Sandbox
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenLesson(lesson.id, 'intuition')}
                                className="studio-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                              >
                                Open
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Pane: Today's SM-2 Review Queue + Main Repo Installers */}
        <aside className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Today&apos;s Review Queue</h2>
              <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                SM-2 spaced repetition persisted locally
              </p>
            </div>
            <span
              className="rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--fg)' }}
            >
              {dueItems.length}
            </span>
          </div>

          <div className="space-y-2.5">
            {reviewQueue.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  onOpenLesson(item.lessonId, item.kind === 'flashcard' ? 'recall' : 'reinforce')
                }
                className="studio-card studio-card-interactive flex w-full flex-col gap-1.5 rounded-xl p-3.5 text-left"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className="inline-flex items-center gap-1 font-semibold"
                    style={{ color: 'var(--fg-muted)' }}
                  >
                    {item.kind === 'flashcard' ? (
                      <Layers className="h-3 w-3" />
                    ) : (
                      <Compass className="h-3 w-3" />
                    )}
                    {item.kind === 'flashcard' ? 'Flashcard' : 'Scenario Quiz'}
                  </span>
                  <span style={{ color: 'var(--fg-faint)' }}>
                    {item.isNew ? 'New' : item.overdueDays > 0 ? `${item.overdueDays}d overdue` : 'Due now'}
                  </span>
                </div>
                <p className="line-clamp-2 text-xs leading-relaxed font-medium">{item.label}</p>
                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                  <span className="truncate">{item.lessonTitle}</span>
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold" style={{ color: 'var(--fg)' }}>
                    Review <ArrowUpRight className="h-3 w-3" />
                  </span>
                </div>
              </button>
            ))}
          </div>

          <div className="studio-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold">Desktop &amp; Android Installers</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  Download native packages for Windows (.exe), macOS (.dmg), Linux (.AppImage / .deb), and Android (.apk) directly from this repository&apos;s releases.
                </p>
              </div>
              <Download className="h-4 w-4 shrink-0" style={{ color: 'var(--fg-muted)' }} />
            </div>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-secondary mt-3.5 inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Download Latest Release
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
