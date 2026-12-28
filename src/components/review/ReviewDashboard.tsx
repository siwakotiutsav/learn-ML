import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  Download,
  Headphones,
  Play,
  RefreshCw,
  Search,
  Settings2,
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
  buildAdaptiveSessionQueue,
  getAdaptiveLessonMasteryPercent,
  getLessonProgressionStatus,
  getStageMasteryPercent,
  type AdaptiveStore,
} from '../../lib/adaptiveEngine';
import { flattenLessons, getLessonSummaryMap } from '../../lib/curriculum';
import { getActiveVoiceLabel, type VoiceRuntimeStatus } from '../../lib/voiceManager';
import { MathFormula } from '../ui/MathFormula';

export const RELEASES_URL = 'https://github.com/siwakotiutsav/learn-ML/releases/latest';

interface ReviewDashboardProps {
  curriculum: CurriculumIndex;
  selectedStageNumber: number | null;
  onSelectStageNumber: (stageNum: number | null) => void;
  adaptiveStore: AdaptiveStore;
  voiceStatus: VoiceRuntimeStatus | null;
  onOpenLesson: (lessonId: LessonId, stage?: LessonStage) => void;
  onOpenVoiceSettings: () => void;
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
          initial={false}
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
  selectedStageNumber,
  onSelectStageNumber,
  adaptiveStore,
  voiceStatus,
  onOpenLesson,
  onOpenVoiceSettings,
}: ReviewDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const allLessons = useMemo(() => flattenLessons(curriculum), [curriculum]);
  const lessonMap = useMemo(() => getLessonSummaryMap(curriculum), [curriculum]);

  const overallMastery = useMemo(
    () => getStageMasteryPercent(allLessons, adaptiveStore),
    [allLessons, adaptiveStore],
  );
  const adaptiveQueue = useMemo(
    () => buildAdaptiveSessionQueue(allLessons, adaptiveStore, new Date(), 7),
    [allLessons, adaptiveStore],
  );

  const prereqRefreshCount = adaptiveQueue.filter((q) => q.type === 'prereq-refresher').length;
  const overdueCount = adaptiveQueue.filter((q) => q.type === 'overdue-review').length;
  const voiceBadge = getActiveVoiceLabel(voiceStatus);

  const featuredLessons = useMemo(() => {
    return curriculum.featuredIds
      .map((id) => lessonMap.get(id))
      .filter((x): x is LessonSummary => Boolean(x));
  }, [lessonMap, curriculum.featuredIds]);

  const filteredStages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return curriculum.stages
      .filter((s) => selectedStageNumber === null || s.stageNumber === selectedStageNumber)
      .map((s) => ({
        ...s,
        lessons: q
          ? s.lessons.filter(
              (l) =>
                l.title.toLowerCase().includes(q) ||
                l.subtitle.toLowerCase().includes(q) ||
                l.analogyTitle.toLowerCase().includes(q) ||
                l.moduleTitle.toLowerCase().includes(q) ||
                s.title.toLowerCase().includes(q),
            )
          : s.lessons,
      }))
      .filter((s) => s.lessons.length > 0);
  }, [curriculum.stages, selectedStageNumber, searchQuery]);

  const visibleCount = filteredStages.reduce((acc, s) => acc + s.lessons.length, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-28 lg:pb-12">
      {/* Editorial Minimal Header */}
      <section className="studio-card rounded-2xl p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2">
            <div
              className="text-xs font-semibold tracking-wider uppercase"
              style={{ color: 'var(--fg-muted)' }}
            >
              Machine Learning by Utsav · {curriculum.totalStages} Progressive Stages · {curriculum.totalLessons} Open Lessons
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Visual intuition and spoken geometry for machine learning.
            </h1>
            <p className="text-sm leading-relaxed sm:text-base" style={{ color: 'var(--fg-muted)' }}>
              Explore any chapter freely with fast on-device Sherpa-ONNX narration, interactive geometric sandboxes, optional Python labs, and a local adaptive review engine—zero locks, zero accounts.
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
                Adaptive Mastery
              </div>
              <div className="mt-0.5 text-lg font-semibold">
                {curriculum.totalLessons} Lessons Open
              </div>
              <div className="text-xs" style={{ color: 'var(--fg-faint)' }}>
                {prereqRefreshCount > 0
                  ? `${prereqRefreshCount} recommended refresh${prereqRefreshCount > 1 ? 'es' : ''}`
                  : overdueCount > 0
                    ? `${overdueCount} overdue SM-2 review${overdueCount > 1 ? 's' : ''}`
                    : 'Jump into any chapter anytime'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Core Intuition Studios */}
      {!searchQuery && selectedStageNumber === null && featuredLessons.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-xl font-semibold">Flagship Visual Walkthroughs</h2>
            <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
              Narrated geometric sandboxes with optional NumPy / scikit-learn labs
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {featuredLessons.map((lesson) => {
              const mastery = getAdaptiveLessonMasteryPercent(lesson, adaptiveStore);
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
                          #{lesson.orderIndex} · {lesson.analogyTitle}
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
                      className="studio-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Listen
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson.id, 'explore')}
                      className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Sandbox
                    </button>
                    {lesson.hasPythonLab && (
                      <button
                        type="button"
                        onClick={() => onOpenLesson(lesson.id, 'python')}
                        className="studio-btn-secondary inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold"
                        aria-label={`Open Python lab for ${lesson.title}`}
                        title="Optional Python lab"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Adaptive Two-Pane Layout: Open 5-Stage Progressive Roadmap + Today's Adaptive Session */}
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr] xl:items-start">
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Progressive Roadmap ({visibleCount})</h2>
              <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                Ordered #1 → #{curriculum.totalLessons} · Open any chapter or jump ahead freely
              </p>
            </div>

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
                className="min-h-[42px] w-full rounded-xl border py-2 pr-8 pl-9 text-xs outline-none transition"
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
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1"
                  style={{ color: 'var(--fg-muted)' }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* 5-Stage Filter Chips */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onSelectStageNumber(null)}
              className="min-h-[38px] shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition"
              style={{
                borderColor: selectedStageNumber === null ? 'var(--accent)' : 'var(--border)',
                backgroundColor: selectedStageNumber === null ? 'var(--accent)' : 'var(--surface)',
                color: selectedStageNumber === null ? 'var(--accent-fg)' : 'var(--fg-muted)',
              }}
            >
              All 5 Stages ({curriculum.totalLessons})
            </button>
            {curriculum.stages.map((st) => {
              const active = selectedStageNumber === st.stageNumber;
              return (
                <button
                  key={st.stageId}
                  type="button"
                  onClick={() => onSelectStageNumber(active ? null : st.stageNumber)}
                  className="min-h-[38px] shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                    color: active ? 'var(--accent-fg)' : 'var(--fg-muted)',
                  }}
                >
                  Stage {st.stageNumber} ({st.lessons.length})
                </button>
              );
            })}
          </div>

          {filteredStages.length === 0 ? (
            <div className="studio-card rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--fg-muted)' }}>
              No lessons match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="space-y-6">
              {filteredStages.map((stage) => {
                const stageMastery = getStageMasteryPercent(stage.lessons, adaptiveStore);
                return (
                  <div key={stage.stageId} className="space-y-3">
                    <div
                      className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-2"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div>
                        <h3 className="text-base font-semibold">{stage.title}</h3>
                        <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                          {stage.description}
                        </p>
                      </div>
                      <span className="font-mono text-xs" style={{ color: 'var(--fg-faint)' }}>
                        {stage.lessons.length} lessons · {stageMastery}% mastery
                      </span>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {stage.lessons.map((lesson) => {
                        const mastery = getAdaptiveLessonMasteryPercent(lesson, adaptiveStore);
                        const status = getLessonProgressionStatus(lesson, adaptiveStore);
                        const completedStages = adaptiveStore.completedStages[lesson.id] ?? [];
                        const totalStageCount = lesson.hasPythonLab ? 5 : 4;
                        const firstPrereq = lesson.prerequisites[0]
                          ? lessonMap.get(lesson.prerequisites[0])
                          : null;

                        return (
                          <article
                            key={lesson.id}
                            className="studio-card studio-card-interactive flex flex-col justify-between rounded-xl p-4"
                            style={{
                              borderColor:
                                status === 'review-needed'
                                  ? 'var(--warn)'
                                  : status === 'mastered'
                                    ? 'var(--ok)'
                                    : 'var(--border)',
                            }}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2.5">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                                    <span className="font-mono font-semibold" style={{ color: 'var(--fg)' }}>
                                      #{lesson.orderIndex}
                                    </span>
                                    <span style={{ color: 'var(--fg-faint)' }}>·</span>
                                    <span style={{ color: 'var(--fg-faint)' }}>{lesson.moduleTitle}</span>
                                    {lesson.hasPythonLab && (
                                      <span
                                        className="rounded border px-1.5 py-0.5 text-[9.5px] font-medium"
                                        style={{ borderColor: 'var(--border)', color: 'var(--fg-muted)' }}
                                      >
                                        Py
                                      </span>
                                    )}
                                    {status === 'review-needed' && (
                                      <span
                                        className="rounded px-1.5 py-0.5 text-[9.5px] font-semibold"
                                        style={{
                                          backgroundColor: 'var(--warn-soft)',
                                          color: 'var(--warn)',
                                        }}
                                      >
                                        Refresh
                                      </span>
                                    )}
                                    {status === 'mastered' && (
                                      <CheckCircle2 className="h-3 w-3" style={{ color: 'var(--ok)' }} />
                                    )}
                                  </div>
                                  <h4 className="mt-1 text-sm font-semibold leading-snug">
                                    {lesson.title}
                                  </h4>
                                </div>
                                <MasteryRing percent={mastery} size={42} stroke={3.5} />
                              </div>

                              <p className="mt-1.5 line-clamp-2 text-xs" style={{ color: 'var(--fg-muted)' }}>
                                {lesson.subtitle}
                              </p>

                              {firstPrereq && (
                                <div className="mt-2 truncate text-[10.5px]" style={{ color: 'var(--fg-faint)' }}>
                                  Recommended first: #{firstPrereq.orderIndex} {firstPrereq.title}
                                  {lesson.prerequisites.length > 1
                                    ? ` +${lesson.prerequisites.length - 1}`
                                    : ''}
                                </div>
                              )}
                            </div>

                            <div
                              className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5"
                              style={{ borderColor: 'var(--border)' }}
                            >
                              <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--fg-faint)' }}>
                                <Clock className="h-3 w-3" />
                                {Math.ceil(lesson.durationSeconds / 60)}m · {completedStages.length}/{totalStageCount}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {lesson.hasPythonLab && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenLesson(lesson.id, 'python')}
                                    className="studio-btn-secondary min-h-[36px] rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                                  >
                                    Python
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenLesson(lesson.id, 'intuition')}
                                  className="studio-btn-primary min-h-[36px] rounded-lg px-3 py-1 text-[11px] font-semibold"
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
                );
              })}
            </div>
          )}
        </section>

        {/* Right Pane: Today's Adaptive Session + Offline Voice Status + Releases */}
        <aside className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Today&apos;s Adaptive Session</h2>
              <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                Gentle suggestions blending refreshers, overdue reviews &amp; next lessons
              </p>
            </div>
            <span
              className="rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--fg)' }}
            >
              {adaptiveQueue.length}
            </span>
          </div>

          <div className="space-y-2.5">
            {adaptiveQueue.map((item) => {
              const isPrereq = item.type === 'prereq-refresher';
              const isOverdue = item.type === 'overdue-review';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenLesson(item.lessonId, item.targetStage)}
                  className="studio-card studio-card-interactive flex w-full flex-col gap-1.5 rounded-xl p-3.5 text-left"
                  style={{
                    borderColor: isPrereq ? 'var(--warn)' : 'var(--border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className="inline-flex items-center gap-1 font-semibold"
                      style={{
                        color: isPrereq
                          ? 'var(--warn)'
                          : isOverdue
                            ? 'var(--fg)'
                            : 'var(--fg-muted)',
                      }}
                    >
                      {isPrereq ? (
                        <AlertCircle className="h-3 w-3" />
                      ) : isOverdue ? (
                        <RefreshCw className="h-3 w-3" />
                      ) : (
                        <Compass className="h-3 w-3" />
                      )}
                      {isPrereq
                        ? 'Recommended Refresh'
                        : isOverdue
                          ? 'Overdue Review'
                          : 'Next Progressive'}
                    </span>
                    <span className="font-mono" style={{ color: 'var(--fg-faint)' }}>
                      #{item.orderIndex} · {item.masteryPercent}%
                    </span>
                  </div>
                  <p className="text-sm font-semibold">{item.lessonTitle}</p>
                  <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                    <span className="line-clamp-1">{item.reason}</span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold" style={{ color: 'var(--fg)' }}>
                      Start <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Offline Voice Engine Card */}
          <div className="studio-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
                  Narration Voice Engine
                </div>
                <h3 className="mt-1 text-base font-semibold">{voiceBadge.label}</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  {voiceBadge.isNeural
                    ? 'Warm Sherpa-ONNX session active with sentence pre-buffering and local WAV caching.'
                    : 'Choose Fast INT8 Piper or High Quality Kokoro in Settings for instant offline neural narration.'}
                </p>
              </div>
              <Headphones
                className="h-4 w-4 shrink-0"
                style={{ color: voiceBadge.isNeural ? 'var(--ok)' : 'var(--fg-muted)' }}
              />
            </div>
            <button
              type="button"
              onClick={onOpenVoiceSettings}
              className="studio-btn-secondary mt-3.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Manage Offline Voice Modules
            </button>
          </div>

          {/* Native Multi-Platform Releases */}
          <div className="studio-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold">Native Offline Installers</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  Full offline packages with native Sherpa-ONNX runtime for Android (.apk), Windows (.exe), macOS (.dmg), and Linux (.AppImage / .deb).
                </p>
              </div>
              <Download className="h-4 w-4 shrink-0" style={{ color: 'var(--fg-muted)' }} />
            </div>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-secondary mt-3.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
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
