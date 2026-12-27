import type {
  Lesson,
  LessonId,
  LessonStage,
  LessonSummary,
  QuizDifficulty,
  ScenarioQuizQuestion,
} from '../types/lesson';
import {
  computeSm2Next,
  formatIntervalLabel,
  isCardDue,
  type ReviewItemKind,
  type ReviewQuality,
  type SrsCardState,
  type SrsStore,
} from './srs';

export type { ReviewItemKind, ReviewQuality, SrsCardState };
export { computeSm2Next, formatIntervalLabel, isCardDue };

export interface PrerequisiteFlag {
  sourceLessonId: LessonId;
  sourceLessonTitle: string;
  errorTag: string;
  flaggedAt: string;
}

export interface ConceptAdaptiveState {
  lessonId: LessonId;
  /** Normalized 0.0 - 1.0 mastery score */
  masteryScore: number;
  /** Normalized 0.0 - 1.0 memory stability (decays over elapsed days) */
  confidenceStability: number;
  /** Count of conceptual errors keyed by misconception errorTag */
  errorPatterns: Record<string, number>;
  /** SM-2 aggregate scheduling for the concept as a whole */
  easeFactor: number;
  intervalDays: number;
  nextReviewAt: string;
  /** Response latency telemetry in milliseconds */
  avgResponseMs: number;
  lastResponseMs: number;
  attempts: number;
  correctAttempts: number;
  lastUpdatedAt: string;
  /** Non-null when a downstream miss propagated back to this prerequisite */
  flaggedByDependent?: PrerequisiteFlag;
}

export interface AdaptiveStore extends SrsStore {
  adaptiveVersion: 2;
  concepts: Record<LessonId, ConceptAdaptiveState>;
  recentHistory: {
    timestamp: string;
    lessonId: LessonId;
    itemId: string;
    kind: ReviewItemKind;
    quality: ReviewQuality;
    responseMs: number;
    errorTag?: string;
  }[];
}

export interface AdaptiveAttemptResult {
  store: AdaptiveStore;
  updatedConcept: ConceptAdaptiveState;
  propagatedPrerequisites: {
    lessonId: LessonId;
    title: string;
    previousMastery: number;
    newMastery: number;
  }[];
  latencyBand: 'fluent' | 'steady' | 'hesitant';
  recommendedDifficulty: QuizDifficulty;
}

export type AdaptiveSessionItemType =
  | 'prereq-refresher'
  | 'overdue-review'
  | 'next-progressive';

export interface AdaptiveSessionItem {
  id: string;
  type: AdaptiveSessionItemType;
  lessonId: LessonId;
  lessonTitle: string;
  stageTitle: string;
  orderIndex: number;
  targetStage: LessonStage;
  reason: string;
  masteryPercent: number;
  overdueDays?: number;
  errorTag?: string;
}

export type ProgressionStatus = 'mastered' | 'review-needed' | 'ready' | 'upcoming';

const ADAPTIVE_STORAGE_KEY = 'ml_by_utsav_adaptive_v2';
const LEGACY_SRS_KEY = 'ml_by_utsav_srs_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export function createEmptyAdaptiveStore(): AdaptiveStore {
  return {
    version: 1,
    adaptiveVersion: 2,
    cards: {},
    completedStages: {},
    concepts: {},
    recentHistory: [],
  };
}

export function loadAdaptiveStore(storage?: Storage): AdaptiveStore {
  const storeObj =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!storeObj) return createEmptyAdaptiveStore();

  try {
    const raw = storeObj.getItem(ADAPTIVE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AdaptiveStore>;
      return {
        version: 1,
        adaptiveVersion: 2,
        cards: parsed.cards ?? {},
        completedStages: parsed.completedStages ?? {},
        concepts: parsed.concepts ?? {},
        recentHistory: Array.isArray(parsed.recentHistory)
          ? parsed.recentHistory.slice(-120)
          : [],
      };
    }

    // Seamless migration from legacy v1 SM-2 store if present
    const legacyRaw = storeObj.getItem(LEGACY_SRS_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<SrsStore>;
      return {
        version: 1,
        adaptiveVersion: 2,
        cards: legacy.cards ?? {},
        completedStages: legacy.completedStages ?? {},
        concepts: {},
        recentHistory: [],
      };
    }
  } catch {
    // Ignore restricted/corrupted storage
  }

  return createEmptyAdaptiveStore();
}

export function saveAdaptiveStore(store: AdaptiveStore, storage?: Storage): void {
  const storeObj =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!storeObj) return;
  try {
    storeObj.setItem(ADAPTIVE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors
  }
}

export function createDefaultConceptState(
  lessonId: LessonId,
  now = new Date(),
): ConceptAdaptiveState {
  return {
    lessonId,
    masteryScore: 0,
    confidenceStability: 0.25,
    errorPatterns: {},
    easeFactor: 2.5,
    intervalDays: 0,
    nextReviewAt: now.toISOString(),
    avgResponseMs: 0,
    lastResponseMs: 0,
    attempts: 0,
    correctAttempts: 0,
    lastUpdatedAt: now.toISOString(),
  };
}

/**
 * Computes time-decayed effective stability & mastery using an exponential forgetting curve.
 * Stability decays smoothly over elapsed days since last review relative to intervalDays.
 */
export function getEffectiveConceptState(
  state: ConceptAdaptiveState | undefined,
  now = new Date(),
): { masteryScore: number; effectiveStability: number; decayRatio: number } {
  if (!state) {
    return { masteryScore: 0, effectiveStability: 0, decayRatio: 1 };
  }
  const elapsedDays = Math.max(
    0,
    (now.getTime() - new Date(state.lastUpdatedAt).getTime()) / DAY_MS,
  );
  const halfLifeDays = Math.max(2, state.intervalDays * (0.9 + state.confidenceStability));
  const decayRatio = elapsedDays <= 0.1 ? 1 : Math.exp(-elapsedDays / (halfLifeDays * 2.2));
  const effectiveStability = round3(clamp(state.confidenceStability * decayRatio, 0.05, 1));
  // Keep 75% structural mastery floor + 25% recency-modulated stability
  const effectiveMastery = round3(
    clamp(state.masteryScore * (0.78 + 0.22 * decayRatio), 0, 1),
  );
  return {
    masteryScore: effectiveMastery,
    effectiveStability,
    decayRatio: round3(decayRatio),
  };
}

export function classifyResponseLatency(responseMs: number): 'fluent' | 'steady' | 'hesitant' {
  if (responseMs <= 7000) return 'fluent';
  if (responseMs <= 16000) return 'steady';
  return 'hesitant';
}

export function getRecommendedDifficulty(masteryScore: number): QuizDifficulty {
  if (masteryScore < 0.45) return 'foundational';
  if (masteryScore < 0.75) return 'intermediate';
  return 'advanced';
}

/**
 * Dynamically orders quiz questions to match the user's current mastery state:
 * - Low mastery (< 0.45): foundational intuition first, building upward.
 * - Mid mastery (0.45 - 0.74): intermediate scenario first, then advanced, then foundational check.
 * - High mastery (>= 0.75): advanced transfer scenarios first so mastered learners aren't bored.
 */
export function selectAdaptiveQuestions(
  questions: ScenarioQuizQuestion[],
  conceptState: ConceptAdaptiveState | undefined,
  now = new Date(),
): ScenarioQuizQuestion[] {
  const { masteryScore } = getEffectiveConceptState(conceptState, now);
  const target = getRecommendedDifficulty(masteryScore);
  const rankMap: Record<QuizDifficulty, Record<QuizDifficulty, number>> = {
    foundational: { foundational: 0, intermediate: 1, advanced: 2 },
    intermediate: { intermediate: 0, advanced: 1, foundational: 2 },
    advanced: { advanced: 0, intermediate: 1, foundational: 2 },
  };
  const ranks = rankMap[target];

  // Prioritize misconceptions the learner previously tripped on within the same difficulty band
  const errors = conceptState?.errorPatterns ?? {};
  return [...questions].sort((a, b) => {
    const rankDiff = (ranks[a.difficulty] ?? 1) - (ranks[b.difficulty] ?? 1);
    if (rankDiff !== 0) return rankDiff;
    const errA = errors[a.errorTag] ?? 0;
    const errB = errors[b.errorTag] ?? 0;
    return errB - errA;
  });
}

/**
 * Core Recurrent Adaptive Feedback Update:
 * 1. Updates the SM-2 card schedule.
 * 2. Updates the current concept's masteryScore, confidenceStability, latency, and errorPatterns.
 * 3. Propagates weighted backward feedback to every prerequisite (and gentler second-order hop)
 *    whenever the learner misses a question or rates "Again" — causing weak prerequisites to
 *    resurface immediately in Today's Adaptive Session!
 */
export function recordAdaptiveAttempt(
  store: AdaptiveStore,
  params: {
    id: string;
    lessonId: LessonId;
    kind: ReviewItemKind;
    quality: ReviewQuality;
    responseMs?: number;
    errorTag?: string;
    lessonMap: Map<LessonId, LessonSummary>;
    now?: Date;
  },
  storage?: Storage,
): AdaptiveAttemptResult {
  const now = params.now ?? new Date();
  const responseMs = Math.max(400, Math.min(120000, params.responseMs ?? 6500));
  const latencyBand = classifyResponseLatency(responseMs);
  const isCorrect = params.quality >= 3;

  // 1. Update SM-2 card state
  const updatedCard = computeSm2Next(store.cards[params.id], {
    id: params.id,
    lessonId: params.lessonId,
    kind: params.kind,
    quality: params.quality,
    now,
  });

  // 2. Update current concept mastery vector
  const existing =
    store.concepts[params.lessonId] ?? createDefaultConceptState(params.lessonId, now);
  const effective = getEffectiveConceptState(existing, now);

  const latencyMultiplier =
    latencyBand === 'fluent' ? 1.15 : latencyBand === 'steady' ? 1.0 : 0.72;

  let nextMastery = effective.masteryScore;
  let nextStability = effective.effectiveStability || 0.25;
  const nextErrors = { ...existing.errorPatterns };

  if (isCorrect) {
    const baseGain =
      params.quality === 5 ? 0.24 : params.quality === 4 ? 0.18 : 0.1;
    // Diminishing returns near 1.0 so mastery asymptotically approaches 1.0
    const headroom = Math.max(0.2, 1 - nextMastery * 0.65);
    nextMastery = clamp(nextMastery + baseGain * latencyMultiplier * headroom, 0, 1);
    nextStability = clamp(
      nextStability + (params.quality === 5 ? 0.18 : 0.12) * latencyMultiplier,
      0.1,
      1,
    );
  } else {
    nextMastery = clamp(nextMastery - 0.2, 0.05, 1);
    nextStability = clamp(nextStability * 0.58, 0.08, 1);
    const tag = params.errorTag || 'conceptual-misconception';
    nextErrors[tag] = (nextErrors[tag] ?? 0) + 1;
  }

  const nextAttempts = existing.attempts + 1;
  const nextAvgMs =
    existing.attempts === 0
      ? responseMs
      : Math.round((existing.avgResponseMs * existing.attempts + responseMs) / nextAttempts);

  const updatedConcept: ConceptAdaptiveState = {
    lessonId: params.lessonId,
    masteryScore: round3(nextMastery),
    confidenceStability: round3(nextStability),
    errorPatterns: nextErrors,
    easeFactor: updatedCard.easeFactor,
    intervalDays: updatedCard.intervalDays,
    nextReviewAt: updatedCard.nextReviewAt,
    avgResponseMs: nextAvgMs,
    lastResponseMs: responseMs,
    attempts: nextAttempts,
    correctAttempts: existing.correctAttempts + (isCorrect ? 1 : 0),
    lastUpdatedAt: now.toISOString(),
    // Clear refresher flag once user succeeds confidently on this concept
    flaggedByDependent: isCorrect ? undefined : existing.flaggedByDependent,
  };

  const nextConcepts: Record<LessonId, ConceptAdaptiveState> = {
    ...store.concepts,
    [params.lessonId]: updatedConcept,
  };

  // 3. Recurrent Backward Propagation along prerequisite DAG
  const propagatedPrerequisites: AdaptiveAttemptResult['propagatedPrerequisites'] = [];
  const currentMeta = params.lessonMap.get(params.lessonId);
  const directPrereqs = currentMeta?.prerequisites ?? [];

  if (!isCorrect && directPrereqs.length > 0) {
    const soonReviewIso = new Date(now.getTime() + 5 * 60 * 1000).toISOString();
    const errorTag = params.errorTag || 'prerequisite-gap';

    for (const prereqId of directPrereqs) {
      const prereqMeta = params.lessonMap.get(prereqId);
      if (!prereqMeta) continue;

      const prevPrereq =
        nextConcepts[prereqId] ?? createDefaultConceptState(prereqId, now);
      const prevEff = getEffectiveConceptState(prevPrereq, now);
      // Lower confidence/mastery on direct prerequisite so it resurfaces for refresh
      const baseline = Math.max(prevEff.masteryScore, 0.35);
      const loweredMastery = round3(clamp(baseline - 0.14, 0.08, 0.88));
      const loweredStability = round3(
        clamp((prevEff.effectiveStability || 0.4) - 0.18, 0.08, 0.9),
      );

      nextConcepts[prereqId] = {
        ...prevPrereq,
        masteryScore: loweredMastery,
        confidenceStability: loweredStability,
        intervalDays: Math.min(prevPrereq.intervalDays, 1),
        nextReviewAt: soonReviewIso,
        lastUpdatedAt: now.toISOString(),
        flaggedByDependent: {
          sourceLessonId: params.lessonId,
          sourceLessonTitle: currentMeta?.title ?? params.lessonId,
          errorTag,
          flaggedAt: now.toISOString(),
        },
      };

      propagatedPrerequisites.push({
        lessonId: prereqId,
        title: prereqMeta.title,
        previousMastery: prevEff.masteryScore,
        newMastery: loweredMastery,
      });

      // Gentle second-order hop (1/3 weight) to foundational ancestors
      for (const grandPrereqId of prereqMeta.prerequisites) {
        if (grandPrereqId === params.lessonId || directPrereqs.includes(grandPrereqId)) {
          continue;
        }
        const prevGrand = nextConcepts[grandPrereqId];
        if (!prevGrand) continue;
        nextConcepts[grandPrereqId] = {
          ...prevGrand,
          confidenceStability: round3(clamp(prevGrand.confidenceStability - 0.05, 0.1, 1)),
        };
      }
    }
  } else if (isCorrect && directPrereqs.length > 0) {
    // Succeeding on an advanced lesson gently reinforces confidence stability of its prerequisites
    for (const prereqId of directPrereqs) {
      const prevPrereq = nextConcepts[prereqId];
      if (!prevPrereq) continue;
      nextConcepts[prereqId] = {
        ...prevPrereq,
        confidenceStability: round3(clamp(prevPrereq.confidenceStability + 0.04, 0.1, 1)),
      };
    }
  }

  const nextStore: AdaptiveStore = {
    ...store,
    cards: {
      ...store.cards,
      [params.id]: updatedCard,
    },
    concepts: nextConcepts,
    recentHistory: [
      ...store.recentHistory.slice(-119),
      {
        timestamp: now.toISOString(),
        lessonId: params.lessonId,
        itemId: params.id,
        kind: params.kind,
        quality: params.quality,
        responseMs,
        errorTag: params.errorTag,
      },
    ],
  };

  saveAdaptiveStore(nextStore, storage);

  return {
    store: nextStore,
    updatedConcept,
    propagatedPrerequisites,
    latencyBand,
    recommendedDifficulty: getRecommendedDifficulty(updatedConcept.masteryScore),
  };
}

export function markAdaptiveStageComplete(
  store: AdaptiveStore,
  lessonId: LessonId,
  stage: LessonStage,
  now = new Date(),
  storage?: Storage,
): AdaptiveStore {
  const existingStages = store.completedStages[lessonId] ?? [];
  const nextStages = existingStages.includes(stage)
    ? existingStages
    : [...existingStages, stage];

  const existingConcept =
    store.concepts[lessonId] ?? createDefaultConceptState(lessonId, now);
  const stageFloor = Math.min(0.32, nextStages.length * 0.08);
  const updatedConcept: ConceptAdaptiveState = {
    ...existingConcept,
    masteryScore: round3(Math.max(existingConcept.masteryScore, stageFloor)),
    lastUpdatedAt: now.toISOString(),
  };

  const nextStore: AdaptiveStore = {
    ...store,
    completedStages: {
      ...store.completedStages,
      [lessonId]: nextStages,
    },
    concepts: {
      ...store.concepts,
      [lessonId]: updatedConcept,
    },
  };
  saveAdaptiveStore(nextStore, storage);
  return nextStore;
}

export function getAdaptiveLessonMasteryPercent(
  lesson: Lesson | LessonSummary,
  store: AdaptiveStore,
  now = new Date(),
): number {
  const concept = store.concepts[lesson.id];
  if (concept) {
    const { masteryScore } = getEffectiveConceptState(concept, now);
    const stageCount = (store.completedStages[lesson.id] ?? []).length;
    const blended = Math.max(masteryScore, Math.min(0.28, stageCount * 0.07));
    return Math.min(100, Math.round(blended * 100));
  }
  const stageCount = (store.completedStages[lesson.id] ?? []).length;
  return Math.min(100, Math.round((stageCount / 4) * 28));
}

export function getStageMasteryPercent(
  lessons: LessonSummary[],
  store: AdaptiveStore,
  now = new Date(),
): number {
  if (lessons.length === 0) return 0;
  const total = lessons.reduce(
    (sum, lesson) => sum + getAdaptiveLessonMasteryPercent(lesson, store, now),
    0,
  );
  return Math.round(total / lessons.length);
}

export function getLessonProgressionStatus(
  lesson: LessonSummary,
  store: AdaptiveStore,
  now = new Date(),
): ProgressionStatus {
  const concept = store.concepts[lesson.id];
  const masteryPct = getAdaptiveLessonMasteryPercent(lesson, store, now);
  if (concept?.flaggedByDependent) return 'review-needed';
  if (masteryPct >= 75) return 'mastered';
  if (lesson.prerequisites.length === 0) return 'ready';

  const prereqsSolid = lesson.prerequisites.every((pid) => {
    const pConcept = store.concepts[pid];
    if (!pConcept) return false;
    return getEffectiveConceptState(pConcept, now).masteryScore >= 0.45;
  });
  return prereqsSolid ? 'ready' : 'upcoming';
}

/**
 * Builds "Today's Adaptive Session" queue strictly blending:
 * 1. Weak prerequisite refreshers (propagated backward from recent misses)
 * 2. Overdue SM-2 reviews
 * 3. Next progressive lesson unlocked in strict orderIndex sequence
 */
export function buildAdaptiveSessionQueue(
  orderedLessons: LessonSummary[],
  store: AdaptiveStore,
  now = new Date(),
  limit = 7,
): AdaptiveSessionItem[] {
  const queue: AdaptiveSessionItem[] = [];
  const seenLessons = new Set<LessonId>();

  // Priority 1: Weak prerequisite refreshers flagged by backward propagation
  const flagged = orderedLessons
    .filter((l) => Boolean(store.concepts[l.id]?.flaggedByDependent))
    .sort((a, b) => a.orderIndex - b.orderIndex);

  for (const lesson of flagged) {
    const flag = store.concepts[lesson.id]?.flaggedByDependent;
    if (!flag) continue;
    seenLessons.add(lesson.id);
    queue.push({
      id: `prereq-${lesson.id}`,
      type: 'prereq-refresher',
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      stageTitle: lesson.stageTitle,
      orderIndex: lesson.orderIndex,
      targetStage: 'recall',
      reason: `Prerequisite refresh triggered by "${flag.sourceLessonTitle}"`,
      masteryPercent: getAdaptiveLessonMasteryPercent(lesson, store, now),
      errorTag: flag.errorTag,
    });
  }

  // Priority 2: Overdue SM-2 reviews (cards already studied whose nextReviewAt <= now)
  const overdueCandidates: {
    lesson: LessonSummary;
    kind: ReviewItemKind;
    overdueDays: number;
    cardId: string;
  }[] = [];

  for (const lesson of orderedLessons) {
    if (seenLessons.has(lesson.id)) continue;
    let maxOverdue = -1;
    let pickedKind: ReviewItemKind = 'recall' as unknown as ReviewItemKind;
    let pickedCardId = '';

    for (const q of lesson.quizzes) {
      const st = store.cards[q.id];
      if (st && isCardDue(st, now)) {
        const od = Math.max(
          0,
          Math.floor((now.getTime() - new Date(st.nextReviewAt).getTime()) / DAY_MS),
        );
        if (od >= maxOverdue) {
          maxOverdue = od;
          pickedKind = 'quiz';
          pickedCardId = q.id;
        }
      }
    }
    for (const fc of lesson.flashcards) {
      const st = store.cards[fc.id];
      if (st && isCardDue(st, now)) {
        const od = Math.max(
          0,
          Math.floor((now.getTime() - new Date(st.nextReviewAt).getTime()) / DAY_MS),
        );
        if (od > maxOverdue) {
          maxOverdue = od;
          pickedKind = 'flashcard';
          pickedCardId = fc.id;
        }
      }
    }

    if (maxOverdue >= 0) {
      overdueCandidates.push({
        lesson,
        kind: pickedKind,
        overdueDays: maxOverdue,
        cardId: pickedCardId,
      });
    }
  }

  overdueCandidates.sort((a, b) => b.overdueDays - a.overdueDays || a.lesson.orderIndex - b.lesson.orderIndex);
  for (const item of overdueCandidates.slice(0, 3)) {
    seenLessons.add(item.lesson.id);
    queue.push({
      id: `overdue-${item.cardId}`,
      type: 'overdue-review',
      lessonId: item.lesson.id,
      lessonTitle: item.lesson.title,
      stageTitle: item.lesson.stageTitle,
      orderIndex: item.lesson.orderIndex,
      targetStage: item.kind === 'flashcard' ? 'recall' : 'reinforce',
      reason:
        item.overdueDays > 0
          ? `SM-2 review overdue by ${item.overdueDays}d`
          : 'Scheduled SM-2 reinforcement due now',
      masteryPercent: getAdaptiveLessonMasteryPercent(item.lesson, store, now),
      overdueDays: item.overdueDays,
    });
  }

  // Priority 3: The single next progressive lesson unlocked in strict orderIndex order
  const nextProgressive = orderedLessons.find((lesson) => {
    if (seenLessons.has(lesson.id)) return false;
    const masteryPct = getAdaptiveLessonMasteryPercent(lesson, store, now);
    return masteryPct < 75;
  });

  if (nextProgressive) {
    seenLessons.add(nextProgressive.id);
    queue.push({
      id: `next-${nextProgressive.id}`,
      type: 'next-progressive',
      lessonId: nextProgressive.id,
      lessonTitle: nextProgressive.title,
      stageTitle: nextProgressive.stageTitle,
      orderIndex: nextProgressive.orderIndex,
      targetStage: 'intuition',
      reason: `Next progressive lesson (#${nextProgressive.orderIndex} of ${orderedLessons.length})`,
      masteryPercent: getAdaptiveLessonMasteryPercent(nextProgressive, store, now),
    });
  }

  // Fill remaining slots gently with the next few progressive concepts so new learners have a crisp path
  for (const lesson of orderedLessons) {
    if (queue.length >= limit) break;
    if (seenLessons.has(lesson.id)) continue;
    const masteryPct = getAdaptiveLessonMasteryPercent(lesson, store, now);
    if (masteryPct >= 75) continue;
    seenLessons.add(lesson.id);
    queue.push({
      id: `next-${lesson.id}`,
      type: 'next-progressive',
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      stageTitle: lesson.stageTitle,
      orderIndex: lesson.orderIndex,
      targetStage: 'intuition',
      reason: `Progressive path · #${lesson.orderIndex}`,
      masteryPercent: masteryPct,
    });
  }

  return queue.slice(0, limit);
}
