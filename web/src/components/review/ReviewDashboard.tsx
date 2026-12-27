import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Clock,
  Compass,
  Headphones,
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

interface ReviewDashboardProps {
  lessons: Lesson[];
  srsStore: SrsStore;
  onOpenLesson: (lessonId: LessonId, stage?: LessonStage) => void;
}

function MasteryRing({
  percent,
  size = 64,
  stroke = 5.5,
  color = '#10B981',
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, percent)) / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148,163,184,0.16)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.75, ease: 'easeOut' }}
          style={{ filter: `drop-shadow(0 0 6px ${color}66)` }}
        />
      </svg>
      <span className="absolute text-xs font-bold text-white">{percent}%</span>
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
  const reviewQueue = dueItems.slice(0, 6);
  const overdueCount = dueItems.filter((d) => !d.isNew).length;

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      {/* Hero Studio Banner */}
      <section className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-cyan-500/12 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-violet-600/12 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-200">
              <Headphones className="h-3.5 w-3.5" />
              Voice-First Visual ML Intuition Studio
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Build geometric intuition, not syntax trivia.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Listen to concise physical analogies synced with interactive mathematics, manipulate parameters directly, and lock concepts into long-term memory with SM-2 spaced repetition.
            </p>
          </div>

          <div className="flex items-center gap-5 rounded-2xl border border-slate-800/90 bg-slate-950/65 px-5 py-4">
            <MasteryRing percent={overallMastery} size={78} stroke={6.5} color="#10B981" />
            <div>
              <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Studio Mastery
              </div>
              <div className="mt-0.5 text-lg font-bold text-white">
                {dueItems.length} Due Today
              </div>
              <div className="text-xs text-slate-400">
                {overdueCount > 0
                  ? `${overdueCount} scheduled SM-2 reviews`
                  : 'All 3 intuition studios ready'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Today's SM-2 Spaced-Repetition Review Queue */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white sm:text-xl">
              Today&apos;s Spaced-Repetition Queue
            </h2>
            <p className="text-xs text-slate-400">
              SM-2 schedules visual recall cards and conceptual scenarios stored locally in your browser.
            </p>
          </div>
          <span className="rounded-full border border-amber-400/35 bg-amber-500/12 px-3 py-1 text-xs font-semibold text-amber-200">
            {dueItems.length} Ready
          </span>
        </div>

        {reviewQueue.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-center text-sm text-emerald-300">
            All scheduled flashcards and scenario quizzes are caught up for today.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {reviewQueue.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  onOpenLesson(item.lessonId, item.kind === 'flashcard' ? 'recall' : 'reinforce')
                }
                className="glass-panel glass-card-hover flex flex-col justify-between rounded-2xl p-4 text-left"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${
                      item.kind === 'flashcard'
                        ? 'border-violet-400/35 bg-violet-500/15 text-violet-200'
                        : 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                    }`}
                  >
                    {item.kind === 'flashcard' ? (
                      <Layers className="h-3 w-3" />
                    ) : (
                      <Compass className="h-3 w-3" />
                    )}
                    {item.kind === 'flashcard' ? 'Visual Flashcard' : 'Scenario Quiz'}
                  </span>
                  <span className="text-slate-400">
                    {item.isNew ? 'New' : item.overdueDays > 0 ? `${item.overdueDays}d overdue` : 'Due now'}
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 text-sm font-semibold text-slate-100">
                  {item.label}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-xs text-slate-400">
                  <span>{item.lessonTitle}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-cyan-300">
                    Review <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Visual Lesson Map */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white sm:text-xl">Visual Lesson Map</h2>
          <p className="text-xs text-slate-400">
            Each lesson flows smoothly through Spoken Intuition → Interactive Sandbox → Visual Recall → Scenario Reinforcement.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {lessons.map((lesson, idx) => {
            const mastery = getLessonMastery(lesson, srsStore);
            const completedStages = srsStore.completedStages[lesson.id] ?? [];
            const dueForLesson = dueItems.filter((d) => d.lessonId === lesson.id).length;

            return (
              <motion.article
                key={lesson.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08 }}
                className="glass-panel glass-card-hover flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className="inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{
                          borderColor: `${lesson.accentHex}44`,
                          backgroundColor: `${lesson.accentHex}16`,
                          color: lesson.accentHex,
                        }}
                      >
                        Lesson 0{lesson.order} • {lesson.analogyTitle}
                      </span>
                      <h3 className="mt-2.5 text-xl font-bold text-white">
                        {lesson.title}
                      </h3>
                    </div>
                    <MasteryRing
                      percent={mastery}
                      size={56}
                      stroke={5}
                      color={mastery >= 75 ? '#10B981' : lesson.accentHex}
                    />
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {lesson.subtitle}
                  </p>

                  {/* Crisp KaTeX preview */}
                  <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800/80 bg-[#070B14]/80 px-3 py-2.5 text-center">
                    <MathFormula latex={lesson.coreEquation.latex} className="text-xs" />
                  </div>

                  {/* 4-Stage completion pills */}
                  <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
                    {(
                      [
                        ['intuition', 'Speak'],
                        ['explore', 'Sandbox'],
                        ['recall', 'Cards'],
                        ['reinforce', 'Quiz'],
                      ] as const
                    ).map(([st, lbl]) => {
                      const done = completedStages.includes(st);
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onOpenLesson(lesson.id, st)}
                          className={`rounded-md border px-2 py-0.5 font-medium transition ${
                            done
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-4">
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {Math.ceil(lesson.durationSeconds / 60)} min
                    </span>
                    <span>• {dueForLesson} due</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson.id, 'explore')}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/75 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-violet-400/50 hover:text-violet-200"
                      title="Jump straight to interactive sandbox"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Sandbox
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson.id, 'intuition')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-md shadow-cyan-500/15 transition hover:brightness-110"
                    >
                      <Play className="h-3.5 w-3.5 fill-slate-950" />
                      Start
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
