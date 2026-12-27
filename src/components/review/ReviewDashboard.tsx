import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Clock,
  Compass,
  Download,
  Layers,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import type { Lesson, LessonId, LessonStage } from '../../types/lesson';
import {
  getDueReviewItems,
  getLessonMastery,
  getOverallMastery,
  type SrsStore,
} from '../../lib/srs';
import { MathFormula } from '../ui/MathFormula';

export const RELEASES_URL = 'https://github.com/siwakotiutsav/learn-ML/releases/latest';

interface ReviewDashboardProps {
  lessons: Lesson[];
  srsStore: SrsStore;
  onOpenLesson: (lessonId: LessonId, stage?: LessonStage) => void;
}

function MasteryRing({
  percent,
  size = 58,
  stroke = 4.5,
}: {
  percent: number;
  size?: number;
  stroke?: number;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, percent)) / 100) * circumference;

  return (
    <div className="relative flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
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
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />
      </svg>
      <span className="absolute font-mono text-xs font-semibold">{percent}%</span>
    </div>
  );
}

export function ReviewDashboard({
  lessons,
  srsStore,
  onOpenLesson,
}: ReviewDashboardProps) {
  const overallMastery = getOverallMastery(lessons, srsStore);
  const dueItems = getDueReviewItems(lessons, srsStore);
  const reviewQueue = dueItems.slice(0, 5);
  const overdueCount = dueItems.filter((d) => !d.isNew).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-24 lg:pb-12">
      {/* Editorial Minimal Header */}
      <section className="studio-card rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2.5">
            <div
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--fg-muted)' }}
            >
              Machine Learning by Utsav
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Visual intuition and spoken geometry for machine learning.
            </h1>
            <p className="text-sm leading-relaxed sm:text-base" style={{ color: 'var(--fg-muted)' }}>
              Listen to concise physical analogies synced with live mathematical visuals, explore parameters directly, and retain concepts through SM-2 spaced repetition.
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
                Overall Mastery
              </div>
              <div className="mt-0.5 text-lg font-semibold">
                {dueItems.length} Due Today
              </div>
              <div className="text-xs" style={{ color: 'var(--fg-faint)' }}>
                {overdueCount > 0 ? `${overdueCount} scheduled reviews` : '3 lessons ready'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Adaptive Two-Pane Tablet/Desktop Dashboard: Lessons + Review Queue */}
      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr] xl:items-start">
        {/* Left Pane: Visual Lesson Map */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Lessons</h2>
            <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
              Listen &amp; Watch → Explore → Active Recall → Reinforce
            </p>
          </div>

          <div className="space-y-4">
            {lessons.map((lesson, idx) => {
              const mastery = getLessonMastery(lesson, srsStore);
              const completedStages = srsStore.completedStages[lesson.id] ?? [];
              const dueForLesson = dueItems.filter((d) => d.lessonId === lesson.id).length;

              return (
                <motion.article
                  key={lesson.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  className="studio-card studio-card-interactive rounded-2xl p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div
                        className="text-[11px] font-semibold tracking-wider uppercase"
                        style={{ color: 'var(--fg-muted)' }}
                      >
                        Lesson 0{lesson.order} · {lesson.analogyTitle}
                      </div>
                      <h3 className="mt-1 text-xl font-semibold">{lesson.title}</h3>
                      <p className="mt-1 text-sm" style={{ color: 'var(--fg-muted)' }}>
                        {lesson.subtitle}
                      </p>
                    </div>
                    <MasteryRing percent={mastery} size={54} stroke={4.5} />
                  </div>

                  {/* KaTeX Core Formula Preview */}
                  <div
                    className="mt-4 overflow-x-auto rounded-xl border px-3.5 py-2.5 text-center"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                  >
                    <MathFormula latex={lesson.coreEquation.latex} className="text-xs" />
                  </div>

                  {/* Stage Pills + Actions */}
                  <div
                    className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3.5"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {(
                        [
                          ['intuition', 'Listen'],
                          ['explore', 'Explore'],
                          ['recall', 'Recall'],
                          ['reinforce', 'Quiz'],
                        ] as const
                      ).map(([st, lbl]) => {
                        const done = completedStages.includes(st);
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => onOpenLesson(lesson.id, st)}
                            className="rounded-md border px-2.5 py-1 font-medium transition"
                            style={{
                              borderColor: done ? 'var(--ok)' : 'var(--border)',
                              backgroundColor: done ? 'var(--ok-soft)' : 'transparent',
                              color: done ? 'var(--ok)' : 'var(--fg-muted)',
                            }}
                          >
                            {lbl}
                          </button>
                        );
                      })}
                      <span className="ml-1 inline-flex items-center gap-1" style={{ color: 'var(--fg-faint)' }}>
                        <Clock className="h-3 w-3" />
                        {Math.ceil(lesson.durationSeconds / 60)}m · {dueForLesson} due
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenLesson(lesson.id, 'explore')}
                        className="studio-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Sandbox
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenLesson(lesson.id, 'intuition')}
                        className="studio-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>

        {/* Right Pane: Today's Review Queue + Native Installers Card */}
        <aside className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Today&apos;s Review Queue</h2>
              <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                SM-2 spaced repetition saved locally
              </p>
            </div>
            <span
              className="rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--fg)' }}
            >
              {dueItems.length}
            </span>
          </div>

          {reviewQueue.length === 0 ? (
            <div className="studio-card rounded-2xl p-6 text-center text-sm" style={{ color: 'var(--ok)' }}>
              All scheduled reviews are complete for today.
            </div>
          ) : (
            <div className="space-y-2.5">
              {reviewQueue.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onOpenLesson(item.lessonId, item.kind === 'flashcard' ? 'recall' : 'reinforce')
                  }
                  className="studio-card studio-card-interactive flex w-full flex-col gap-2 rounded-xl p-4 text-left"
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
                  <p className="line-clamp-2 text-sm font-medium">{item.label}</p>
                  <div className="flex items-center justify-between text-xs" style={{ color: 'var(--fg-muted)' }}>
                    <span>{item.lessonTitle}</span>
                    <span className="inline-flex items-center gap-0.5 font-semibold" style={{ color: 'var(--fg)' }}>
                      Review <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Direct Main-Repo Native Installers Link */}
          <div className="studio-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold">Desktop &amp; Android Installers</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  Install native packages for Windows (.exe), macOS (.dmg), Linux (.AppImage / .deb), and Android (.apk) directly from this repository&apos;s latest release.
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
