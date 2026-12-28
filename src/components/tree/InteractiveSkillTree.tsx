import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Headphones,
  Search,
  X,
} from 'lucide-react';
import type {
  CurriculumIndex,
  CurriculumStage,
  LessonId,
  LessonStage,
  LessonSummary,
} from '../../types/lesson';
import {
  getAdaptiveLessonMasteryPercent,
  getEffectiveConceptState,
  isCardDue,
  type AdaptiveStore,
} from '../../lib/adaptiveEngine';
import type { LastVisitedLesson } from '../../lib/syncEngine';

interface InteractiveSkillTreeProps {
  curriculum: CurriculumIndex;
  selectedStageNumber: number | null;
  onSelectStageNumber: (stageNum: number | null) => void;
  adaptiveStore: AdaptiveStore;
  lastVisited: LastVisitedLesson | null;
  onOpenLesson: (lessonId: LessonId, stage?: LessonStage) => void;
  onStartCommuteChapter: (stage: CurriculumStage) => void;
}

type NodeVisualState = 'unseen' | 'in-progress' | 'mastered' | 'due';

const STAGE_LABEL_MAP: Record<string, string> = {
  intuition: 'Listen',
  explore: 'Explore',
  python: 'Python',
  recall: 'Flashcards',
  reinforce: 'Reinforce',
};

function computeNodeState(
  lesson: LessonSummary,
  store: AdaptiveStore,
  now: Date,
): {
  state: NodeVisualState;
  masteryPct: number;
  stageFrac: number;
  reachedLabel: string;
} {
  const masteryPct = getAdaptiveLessonMasteryPercent(lesson, store, now);
  const concept = store.concepts[lesson.id];
  const completed = store.completedStages[lesson.id] ?? [];
  const totalStages = lesson.hasPythonLab ? 5 : 4;
  const stageFrac = Math.min(1, completed.length / totalStages);

  const stageOrder: LessonStage[] = lesson.hasPythonLab
    ? ['intuition', 'explore', 'python', 'recall', 'reinforce']
    : ['intuition', 'explore', 'recall', 'reinforce'];
  let reachedLabel = 'Unseen';
  for (const s of stageOrder) {
    if (completed.includes(s)) reachedLabel = STAGE_LABEL_MAP[s];
  }
  if (reachedLabel === 'Unseen' && concept && concept.attempts > 0) {
    reachedLabel = 'Reinforce';
  }

  // Check if flagged by prerequisite decay or overdue SM-2 card
  const hasDueReviewedCard = [...lesson.flashcards, ...lesson.quizzes].some((item) => {
    const card = store.cards[item.id];
    return Boolean(card && isCardDue(card, now));
  });
  const decayed =
    Boolean(concept?.flaggedByDependent) ||
    (Boolean(concept) &&
      concept!.attempts > 0 &&
      getEffectiveConceptState(concept, now).decayRatio < 0.65);

  if (concept?.flaggedByDependent || (hasDueReviewedCard && masteryPct < 85) || decayed) {
    return { state: 'due', masteryPct, stageFrac, reachedLabel };
  }
  if (masteryPct >= 75) {
    return { state: 'mastered', masteryPct, stageFrac, reachedLabel: 'Mastered' };
  }
  if (completed.length > 0 || (concept && concept.attempts > 0)) {
    return { state: 'in-progress', masteryPct, stageFrac, reachedLabel };
  }
  return { state: 'unseen', masteryPct: 0, stageFrac: 0, reachedLabel: 'Unseen' };
}

function NodeGlyph({
  state,
  stageFrac,
  masteryPct,
}: {
  state: NodeVisualState;
  stageFrac: number;
  masteryPct: number;
}) {
  const size = 34;
  const r = 13;
  const circ = 2 * Math.PI * r;
  const fillFrac = Math.max(stageFrac, masteryPct / 100, 0.25);

  if (state === 'mastered') {
    return (
      <span
        className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: 'var(--fg)', color: 'var(--bg)' }}
        aria-label="Mastered"
      >
        <Check className="h-4 w-4 stroke-[2.7]" />
      </span>
    );
  }

  if (state === 'due') {
    return (
      <span
        className="relative flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border-2"
        style={{
          borderColor: 'var(--warn)',
          backgroundColor: 'var(--warn-soft)',
          color: 'var(--warn)',
        }}
        aria-label="Due for Review"
      >
        <span
          className="absolute inset-0 animate-ping rounded-full opacity-25"
          style={{ backgroundColor: 'var(--warn)' }}
        />
        <AlertTriangle className="relative h-3.5 w-3.5" />
      </span>
    );
  }

  if (state === 'in-progress') {
    return (
      <span className="relative flex h-[34px] w-[34px] shrink-0 items-center justify-center" aria-label="In Progress">
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring-track)" strokeWidth="3" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--fg)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - Math.min(0.95, fillFrac))}
          />
        </svg>
        <span
          className="absolute h-2 w-2 rounded-full"
          style={{ backgroundColor: 'var(--fg)' }}
        />
      </span>
    );
  }

  // Unseen: crisp hairline outline
  return (
    <span
      className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full border"
      style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--canvas-bg)' }}
      aria-label="Unseen"
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--fg-faint)' }} />
    </span>
  );
}

export function InteractiveSkillTree({
  curriculum,
  selectedStageNumber,
  onSelectStageNumber,
  adaptiveStore,
  lastVisited,
  onOpenLesson,
  onStartCommuteChapter,
}: InteractiveSkillTreeProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTracks, setExpandedTracks] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: false,
    4: true,
    5: true,
  });

  const now = useMemo(() => new Date(), [adaptiveStore]);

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
                s.title.toLowerCase().includes(q),
            )
          : s.lessons,
      }))
      .filter((s) => s.lessons.length > 0);
  }, [curriculum.stages, selectedStageNumber, searchQuery]);

  const toggleTrack = (stageNumber: number) => {
    setExpandedTracks((prev) => ({ ...prev, [stageNumber]: !prev[stageNumber] }));
  };

  return (
    <section className="space-y-4">
      {/* Header + Legend + Search */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Interactive Skill Tree</h2>
          <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
            5 connected tracks · Open any node freely — zero forced locks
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
            placeholder="Jump to any of 170 nodes..."
            aria-label="Search skill tree lessons"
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

      {/* Node State Legend + Track Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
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
            All 5 Tracks ({curriculum.totalLessons})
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
                Track {st.stageNumber}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
          <span>○ Unseen</span>
          <span>◐ In Progress</span>
          <span>● Mastered</span>
          <span style={{ color: 'var(--warn)' }}>⚠ Due for Review</span>
        </div>
      </div>

      {/* 5 Connected Progression Tracks */}
      {filteredStages.length === 0 ? (
        <div className="studio-card rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--fg-muted)' }}>
          No skill tree nodes match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredStages.map((stage) => {
            const nodeStates = stage.lessons.map((l) => ({
              lesson: l,
              ...computeNodeState(l, adaptiveStore, now),
            }));
            const masteredCount = nodeStates.filter((n) => n.state === 'mastered').length;
            const dueCount = nodeStates.filter((n) => n.state === 'due').length;
            const trackPct = Math.round((masteredCount / Math.max(1, stage.lessons.length)) * 100);

            const isExpanded =
              Boolean(searchQuery.trim()) ||
              selectedStageNumber === stage.stageNumber ||
              Boolean(expandedTracks[stage.stageNumber]);

            const visibleNodes = isExpanded ? nodeStates : nodeStates.slice(0, 6);
            const trackLastVisited =
              lastVisited && lastVisited.stageNumber === stage.stageNumber
                ? lastVisited.lessonTitle
                : null;

            return (
              <div key={stage.stageId} className="studio-card rounded-2xl p-4 sm:p-5">
                {/* Track Header + Progress Bar + Commute Audio Trigger */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold uppercase"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--fg)' }}
                      >
                        Track {stage.stageNumber}
                      </span>
                      <h3 className="text-base font-semibold sm:text-lg">
                        {stage.title.replace(/^Stage \d+ — /, '')}
                      </h3>
                      {dueCount > 0 && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
                        >
                          {dueCount} due
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--fg-muted)' }}>
                      <span className="font-mono">
                        Track {stage.stageNumber}: {masteredCount} / {stage.lessons.length} mastered
                      </span>
                      {trackLastVisited && (
                        <span>· Last visited: <strong style={{ color: 'var(--fg)' }}>{trackLastVisited}</strong></span>
                      )}
                    </div>

                    {/* Track Completion Bar */}
                    <div
                      className="mt-2.5 h-1.5 w-full max-w-md overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--ring-track)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(masteredCount > 0 ? 4 : 0, trackPct)}%`,
                          backgroundColor: trackPct >= 75 ? 'var(--ok)' : 'var(--fg)',
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartCommuteChapter(stage)}
                      className="studio-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                      title="Play this entire track hands-free"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      Commute
                    </button>

                    {stage.lessons.length > 6 && !searchQuery.trim() && selectedStageNumber === null && (
                      <button
                        type="button"
                        onClick={() => toggleTrack(stage.stageNumber)}
                        className="studio-btn-secondary inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium"
                      >
                        {isExpanded ? (
                          <>
                            Compact <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            All {stage.lessons.length} <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Connected Node Spine */}
                <div className="relative mt-4 pl-2">
                  {/* Vertical connecting spine */}
                  <div
                    className="pointer-events-none absolute top-4 bottom-4 left-[26px] w-px"
                    style={{ backgroundColor: 'var(--border-strong)' }}
                  />

                  <div className="grid gap-2 sm:grid-cols-2">
                    {visibleNodes.map(({ lesson, state, masteryPct, stageFrac, reachedLabel }) => {
                      const isLastHere = lastVisited?.lessonId === lesson.id;
                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => onOpenLesson(lesson.id, 'intuition')}
                          className="group relative flex min-h-[64px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition hover:border-[var(--border-strong)] active:scale-[0.99]"
                          style={{
                            borderColor:
                              state === 'due'
                                ? 'var(--warn)'
                                : isLastHere
                                  ? 'var(--fg)'
                                  : 'var(--border)',
                            backgroundColor: isLastHere
                              ? 'var(--surface-subtle)'
                              : 'var(--canvas-bg)',
                          }}
                        >
                          <NodeGlyph state={state} stageFrac={stageFrac} masteryPct={masteryPct} />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[10.5px]" style={{ color: 'var(--fg-faint)' }}>
                              <span className="font-mono font-semibold" style={{ color: 'var(--fg-muted)' }}>
                                #{lesson.orderIndex}
                              </span>
                              <span>·</span>
                              <span
                                style={{
                                  color:
                                    state === 'due'
                                      ? 'var(--warn)'
                                      : state === 'mastered'
                                        ? 'var(--ok)'
                                        : 'var(--fg-muted)',
                                }}
                              >
                                {state === 'in-progress'
                                  ? `${reachedLabel} (${masteryPct}%)`
                                  : state === 'mastered'
                                    ? `Mastered (${masteryPct}%)`
                                    : state === 'due'
                                      ? `Review due (${masteryPct}%)`
                                      : 'Unseen'}
                              </span>
                              {lesson.hasPythonLab && (
                                <span
                                  className="rounded border px-1 py-0 text-[9px]"
                                  style={{ borderColor: 'var(--border)' }}
                                >
                                  Py
                                </span>
                              )}
                            </div>

                            <div className="mt-0.5 truncate text-xs font-semibold sm:text-sm" style={{ color: 'var(--fg)' }}>
                              {lesson.title}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {!isExpanded && stage.lessons.length > 6 && (
                    <button
                      type="button"
                      onClick={() => toggleTrack(stage.stageNumber)}
                      className="mt-2.5 w-full rounded-xl border border-dashed py-2 text-center text-xs font-medium transition hover:opacity-85"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--fg-muted)' }}
                    >
                      Show remaining {stage.lessons.length - 6} connected nodes in Track {stage.stageNumber}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
