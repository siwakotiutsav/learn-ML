import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Headphones,
  Search,
  Sparkles,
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
import type { CompanionMood, CompanionSettings } from '../../lib/companionStore';
import type { LastVisitedLesson } from '../../lib/syncEngine';
import { CompanionFigure } from '../companions/CompanionFigure';

interface InteractiveSkillTreeProps {
  curriculum: CurriculumIndex;
  selectedStageNumber: number | null;
  onSelectStageNumber: (stageNum: number | null) => void;
  adaptiveStore: AdaptiveStore;
  lastVisited: LastVisitedLesson | null;
  companionSettings: CompanionSettings;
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

// Alternating winding horizontal offsets (% from left of the path lane)
// Designed so nodes sway gracefully left -> center -> right -> center on every screen width
const WINDING_X_PCT = [50, 32, 50, 68];
const ROW_H = 108;
const NODE_TOP_OFFSET = 58;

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

function SteppingStoneNode({
  state,
  stageFrac,
  masteryPct,
  orderIndex,
  isCurrent,
}: {
  state: NodeVisualState;
  stageFrac: number;
  masteryPct: number;
  orderIndex: number;
  isCurrent: boolean;
}) {
  const size = 56;
  const r = 23;
  const circ = 2 * Math.PI * r;
  const fillFrac = Math.max(stageFrac, masteryPct / 100, 0.22);

  return (
    <div
      className="relative flex items-center justify-center transition-transform duration-150 group-hover:scale-105 group-active:scale-95"
      style={{ width: size, height: size }}
    >
      {/* Subtle stepping-stone depth shadow */}
      <span
        className="pointer-events-none absolute inset-x-1 -bottom-1 h-4 rounded-full opacity-35"
        style={{ backgroundColor: 'var(--border-strong)' }}
      />

      {/* Active halo ring */}
      {isCurrent && (
        <span
          className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-dashed"
          style={{ borderColor: 'var(--accent-blue)' }}
        />
      )}

      {state === 'mastered' && (
        <span
          className="relative flex h-[50px] w-[50px] items-center justify-center rounded-full border-2 shadow-sm"
          style={{
            backgroundColor: 'var(--fg)',
            borderColor: 'var(--ok)',
            color: 'var(--bg)',
          }}
          aria-label="Mastered"
        >
          <Check className="h-5 w-5 stroke-[2.8]" />
        </span>
      )}

      {state === 'due' && (
        <span
          className="relative flex h-[50px] w-[50px] items-center justify-center rounded-full border-2"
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
          <AlertTriangle className="relative h-5 w-5" />
        </span>
      )}

      {state === 'in-progress' && (
        <span
          className="relative flex h-[54px] w-[54px] items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--surface-elevated)' }}
          aria-label="In Progress"
        >
          <svg width={54} height={54} className="-rotate-90">
            <circle cx={27} cy={27} r={r} fill="none" stroke="var(--ring-track)" strokeWidth="4" />
            <circle
              cx={27}
              cy={27}
              r={r}
              fill="none"
              stroke="var(--accent-blue)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - Math.min(0.95, fillFrac))}
            />
          </svg>
          <span className="absolute font-mono text-[11px] font-bold" style={{ color: 'var(--fg)' }}>
            {masteryPct > 0 ? `${masteryPct}%` : `#${orderIndex}`}
          </span>
        </span>
      )}

      {state === 'unseen' && (
        <span
          className="relative flex h-[48px] w-[48px] items-center justify-center rounded-full border-2"
          style={{
            borderColor: isCurrent ? 'var(--fg)' : 'var(--border-strong)',
            backgroundColor: 'var(--canvas-bg)',
            color: 'var(--fg-muted)',
          }}
          aria-label="Unseen"
        >
          <span className="font-mono text-xs font-semibold">#{orderIndex}</span>
        </span>
      )}
    </div>
  );
}

export function InteractiveSkillTree({
  curriculum,
  selectedStageNumber,
  onSelectStageNumber,
  adaptiveStore,
  lastVisited,
  companionSettings,
  onOpenLesson,
  onStartCommuteChapter,
}: InteractiveSkillTreeProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTracks, setExpandedTracks] = useState<Record<number, boolean>>({
    1: true,
    2: false,
    3: false,
    4: false,
    5: false,
    6: true,
  });

  const now = useMemo(() => new Date(), [adaptiveStore]);

  // Display Road to Transformers (Track 6) first when viewing all tracks so it pops immediately,
  // while keeping filter pills in numerical order.
  const orderedStages = useMemo(() => {
    const list = [...curriculum.stages];
    if (selectedStageNumber === null && !searchQuery.trim()) {
      const transformers = list.filter((s) => s.stageId === 'road-to-transformers');
      const rest = list.filter((s) => s.stageId !== 'road-to-transformers');
      return [...transformers, ...rest];
    }
    return list;
  }, [curriculum.stages, selectedStageNumber, searchQuery]);

  const filteredStages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderedStages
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
  }, [orderedStages, selectedStageNumber, searchQuery]);

  // Determine the single node ID where the active companion sits & hops between
  const activeCompanionNodeId = useMemo(() => {
    if (lastVisited) {
      const exists = filteredStages.some((s) =>
        s.lessons.some((l) => l.id === lastVisited.lessonId),
      );
      if (exists) return lastVisited.lessonId;
    }
    return filteredStages[0]?.lessons[0]?.id ?? null;
  }, [lastVisited, filteredStages]);

  const toggleTrack = (stageNumber: number) => {
    setExpandedTracks((prev) => ({ ...prev, [stageNumber]: !prev[stageNumber] }));
  };

  return (
    <section className="space-y-4">
      {/* Header + Search */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Winding Skill Tree</h2>
          <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
            {curriculum.totalStages} connected tracks · {curriculum.totalLessons} open nodes — zero lockouts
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
            placeholder={`Jump to any of ${curriculum.totalLessons} nodes...`}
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

      {/* Track Filter Pills + State Legend */}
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
            All {curriculum.totalStages} Tracks ({curriculum.totalLessons})
          </button>
          {curriculum.stages.map((st) => {
            const active = selectedStageNumber === st.stageNumber;
            const isTransformers = st.stageId === 'road-to-transformers';
            return (
              <button
                key={st.stageId}
                type="button"
                onClick={() => onSelectStageNumber(active ? null : st.stageNumber)}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition"
                style={{
                  borderColor: active
                    ? 'var(--accent)'
                    : isTransformers
                      ? 'var(--accent-blue)'
                      : 'var(--border)',
                  backgroundColor: active
                    ? 'var(--accent)'
                    : isTransformers
                      ? 'var(--accent-blue-soft)'
                      : 'var(--surface)',
                  color: active
                    ? 'var(--accent-fg)'
                    : isTransformers
                      ? 'var(--accent-blue)'
                      : 'var(--fg-muted)',
                }}
              >
                {isTransformers && <Sparkles className="h-3 w-3" />}
                {isTransformers ? 'Transformers' : `Track ${st.stageNumber}`}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
          <span>○ Unseen</span>
          <span>◐ Stage Ring</span>
          <span>● Mastered</span>
          <span style={{ color: 'var(--warn)' }}>⚠ Due</span>
        </div>
      </div>

      {/* Connected Winding Vertical Tracks */}
      {filteredStages.length === 0 ? (
        <div className="studio-card rounded-2xl p-8 text-center text-sm" style={{ color: 'var(--fg-muted)' }}>
          No skill tree nodes match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-5">
          {filteredStages.map((stage) => {
            const nodeStates = stage.lessons.map((l) => ({
              lesson: l,
              ...computeNodeState(l, adaptiveStore, now),
            }));
            const masteredCount = nodeStates.filter((n) => n.state === 'mastered').length;
            const dueCount = nodeStates.filter((n) => n.state === 'due').length;
            const trackPct = Math.round((masteredCount / Math.max(1, stage.lessons.length)) * 100);
            const isTransformers = stage.stageId === 'road-to-transformers';

            const isExpanded =
              Boolean(searchQuery.trim()) ||
              selectedStageNumber === stage.stageNumber ||
              Boolean(expandedTracks[stage.stageNumber]);

            const defaultPreviewCount = isTransformers ? 10 : 8;
            const visibleNodes = isExpanded
              ? nodeStates
              : nodeStates.slice(0, defaultPreviewCount);

            const pathHeight = Math.max(ROW_H, visibleNodes.length * ROW_H + 16);
            const coords = visibleNodes.map((_, i) => ({
              xPct: WINDING_X_PCT[i % WINDING_X_PCT.length],
              y: i * ROW_H + NODE_TOP_OFFSET,
            }));

            return (
              <div
                key={stage.stageId}
                className="studio-card rounded-2xl p-4 sm:p-5"
                style={{
                  borderColor: isTransformers ? 'var(--accent-blue)' : 'var(--border)',
                }}
              >
                {/* Track Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold uppercase"
                        style={{
                          borderColor: isTransformers ? 'var(--accent-blue)' : 'var(--border-strong)',
                          backgroundColor: isTransformers ? 'var(--accent-blue-soft)' : 'transparent',
                          color: isTransformers ? 'var(--accent-blue)' : 'var(--fg)',
                        }}
                      >
                        {isTransformers ? 'New · Track 6' : `Track ${stage.stageNumber}`}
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

                    <p className="mt-1 text-xs" style={{ color: 'var(--fg-muted)' }}>
                      {stage.description}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--fg-muted)' }}>
                      <span className="font-mono">
                        {masteredCount} / {stage.lessons.length} mastered ({trackPct}%)
                      </span>
                      {lastVisited && lastVisited.stageNumber === stage.stageNumber && (
                        <span>
                          · Current: <strong style={{ color: 'var(--fg)' }}>{lastVisited.lessonTitle}</strong>
                        </span>
                      )}
                    </div>

                    <div
                      className="mt-2 h-1.5 w-full max-w-md overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--ring-track)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(masteredCount > 0 ? 4 : 0, trackPct)}%`,
                          backgroundColor: trackPct >= 75 ? 'var(--ok)' : isTransformers ? 'var(--accent-blue)' : 'var(--fg)',
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartCommuteChapter(stage)}
                      className="studio-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                      title="Play this track hands-free"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      Commute
                    </button>

                    {stage.lessons.length > defaultPreviewCount &&
                      !searchQuery.trim() &&
                      selectedStageNumber === null && (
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

                {/* Winding Vertical SVG Path Canvas */}
                <div className="relative mt-5 overflow-hidden rounded-2xl border py-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)', height: pathHeight }}>
                  {/* Smooth Curved SVG Path Spine */}
                  <svg
                    viewBox={`0 0 100 ${pathHeight}`}
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    aria-hidden="true"
                  >
                    {coords.slice(0, -1).map((from, i) => {
                      const to = coords[i + 1];
                      const midY = (from.y + to.y) / 2;
                      const d = `M ${from.xPct} ${from.y} C ${from.xPct} ${midY}, ${to.xPct} ${midY}, ${to.xPct} ${to.y}`;
                      const segMastered =
                        visibleNodes[i].state === 'mastered' &&
                        visibleNodes[i + 1].state === 'mastered';
                      const segActive =
                        visibleNodes[i].state !== 'unseen' ||
                        visibleNodes[i + 1].state !== 'unseen';
                      return (
                        <path
                          key={`seg-${i}`}
                          d={d}
                          fill="none"
                          stroke={
                            segMastered
                              ? 'var(--ok)'
                              : segActive
                                ? 'var(--accent-blue)'
                                : 'var(--border-strong)'
                          }
                          strokeWidth={segActive ? 1.1 : 0.7}
                          strokeDasharray={segMastered ? undefined : '2.4 2.4'}
                          vectorEffect="non-scaling-stroke"
                          style={{ strokeWidth: segActive ? '3px' : '2px' }}
                        />
                      );
                    })}
                  </svg>

                  {/* Interactive Stepping-Stone Nodes + Hopping Active Companion */}
                  {visibleNodes.map(({ lesson, state, masteryPct, stageFrac, reachedLabel }, idx) => {
                    const pos = coords[idx];
                    const isLeftSide = pos.xPct < 45;
                    const isRightSide = pos.xPct > 55;
                    const isCurrentNode = activeCompanionNodeId === lesson.id;
                    const companionMood: CompanionMood =
                      state === 'due'
                        ? 'warning'
                        : state === 'mastered'
                          ? 'celebrating'
                          : state === 'in-progress'
                            ? 'exploring'
                            : 'idle';

                    // Place label on the roomy side opposite the curve swing so mobile never clips
                    const labelOnRight = !isRightSide;

                    return (
                      <div
                        key={lesson.id}
                        className="absolute -translate-x-1/2 -translate-y-1/2"
                        style={{
                          left: `${pos.xPct}%`,
                          top: pos.y,
                          zIndex: isCurrentNode ? 15 : 10,
                        }}
                      >
                        <div className="relative flex items-center">
                          {/* Hopping Active Companion beside the current node */}
                          {isCurrentNode && companionSettings.displayMode !== 'off' && (
                            <motion.div
                              layoutId="skill-tree-hopping-companion"
                              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                              className={`pointer-events-none absolute -top-11 left-1/2 -translate-x-1/2 sm:top-1/2 sm:-translate-y-1/2 sm:translate-x-0 ${
                                labelOnRight
                                  ? 'sm:left-auto sm:right-[62px]'
                                  : 'sm:right-auto sm:left-[62px]'
                              }`}
                            >
                              <CompanionFigure
                                companion={companionSettings.activeCompanion}
                                displayMode={companionSettings.displayMode === 'badge' ? 'badge' : 'full'}
                                mood={companionMood}
                                size="xs"
                              />
                            </motion.div>
                          )}

                          {/* Stepping-Stone Node Button */}
                          <button
                            type="button"
                            onClick={() => onOpenLesson(lesson.id, 'intuition')}
                            className="group relative flex touch-manipulation items-center focus:outline-none"
                            aria-label={`Open #${lesson.orderIndex} ${lesson.title} (${state})`}
                          >
                            <SteppingStoneNode
                              state={state}
                              stageFrac={stageFrac}
                              masteryPct={masteryPct}
                              orderIndex={lesson.orderIndex}
                              isCurrent={isCurrentNode}
                            />

                            {/* Compact Side Label Pill */}
                            <div
                              className={`absolute top-1/2 w-[124px] -translate-y-1/2 rounded-xl border px-2.5 py-1.5 text-left transition group-hover:border-[var(--border-strong)] sm:w-[196px] ${
                                labelOnRight
                                  ? 'left-[62px]'
                                  : isLeftSide
                                    ? 'left-[62px]'
                                    : 'right-[62px] text-right'
                              }`}
                              style={{
                                borderColor: isCurrentNode
                                  ? 'var(--accent-blue)'
                                  : state === 'due'
                                    ? 'var(--warn)'
                                    : 'var(--border)',
                                backgroundColor: isCurrentNode
                                  ? 'var(--surface-subtle)'
                                  : 'var(--surface)',
                              }}
                            >
                              <div className="flex items-center gap-1 text-[10px]" style={{ color: 'var(--fg-faint)', justifyContent: labelOnRight ? 'flex-start' : 'flex-end' }}>
                                <span
                                  className="font-semibold"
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
                                    ? `${reachedLabel} · ${masteryPct}%`
                                    : state === 'mastered'
                                      ? 'Mastered'
                                      : state === 'due'
                                        ? 'Review Due'
                                        : 'Open'}
                                </span>
                                {lesson.hasPythonLab && (
                                  <span
                                    className="rounded border px-1 text-[8.5px]"
                                    style={{ borderColor: 'var(--border)' }}
                                  >
                                    Py
                                  </span>
                                )}
                              </div>
                              <div
                                className="mt-0.5 line-clamp-2 text-[11px] leading-snug font-semibold sm:text-xs"
                                style={{ color: 'var(--fg)' }}
                              >
                                {lesson.title}
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!isExpanded && stage.lessons.length > defaultPreviewCount && (
                  <button
                    type="button"
                    onClick={() => toggleTrack(stage.stageNumber)}
                    className="mt-3 w-full rounded-xl border border-dashed py-2.5 text-center text-xs font-semibold transition hover:opacity-85"
                    style={{ borderColor: 'var(--border-strong)', color: 'var(--fg-muted)' }}
                  >
                    Expand remaining {stage.lessons.length - defaultPreviewCount} winding nodes in {stage.title.replace(/^Stage \d+ — /, '')}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
