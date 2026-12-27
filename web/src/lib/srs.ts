import type { Lesson, LessonId } from '../types/lesson';

export type ReviewQuality = 1 | 3 | 4 | 5; // Again | Hard | Good | Easy

export type ReviewItemKind = 'flashcard' | 'quiz';

export interface SrsCardState {
  id: string;
  lessonId: LessonId;
  kind: ReviewItemKind;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  lastQuality: ReviewQuality;
  lastReviewedAt: string;
  nextReviewAt: string;
}

export interface SrsStore {
  version: 1;
  cards: Record<string, SrsCardState>;
  completedStages: Record<string, string[]>; // lessonId -> stage[]
}

export interface DueReviewItem {
  id: string;
  lessonId: LessonId;
  lessonTitle: string;
  kind: ReviewItemKind;
  label: string;
  isNew: boolean;
  overdueDays: number;
  state?: SrsCardState;
}

const STORAGE_KEY = 'ml_intuition_studio_srs_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

export function createEmptySrsStore(): SrsStore {
  return {
    version: 1,
    cards: {},
    completedStages: {},
  };
}

export function loadSrsStore(): SrsStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptySrsStore();
    const parsed = JSON.parse(raw) as Partial<SrsStore>;
    return {
      version: 1,
      cards: parsed.cards ?? {},
      completedStages: parsed.completedStages ?? {},
    };
  } catch {
    return createEmptySrsStore();
  }
}

export function saveSrsStore(store: SrsStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

/**
 * Standard SM-2 spaced-repetition calculation.
 * - Quality 1 ("Again" / wrong quiz answer): resets repetitions to 0,
 *   schedules an immediate/short review (10 minutes / 0.007 days) so the
 *   concept returns rapidly after Smart Replay.
 * - Quality 3 ("Hard"): gentle interval expansion, slight ease penalty.
 * - Quality 4 ("Good"): standard SM-2 progression (1d -> 6d -> interval * EF).
 * - Quality 5 ("Easy"): accelerated progression with EF bonus.
 */
export function computeSm2Next(
  previous: SrsCardState | undefined,
  params: {
    id: string;
    lessonId: LessonId;
    kind: ReviewItemKind;
    quality: ReviewQuality;
    now?: Date;
  },
): SrsCardState {
  const now = params.now ?? new Date();
  const q = params.quality;
  const prevEf = previous?.easeFactor ?? 2.5;
  const prevReps = previous?.repetitions ?? 0;
  const prevInterval = previous?.intervalDays ?? 0;
  const prevLapses = previous?.lapses ?? 0;

  let nextEf = prevEf + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (nextEf < 1.3) nextEf = 1.3;
  nextEf = Math.round(nextEf * 100) / 100;

  let nextReps: number;
  let nextIntervalDays: number;
  let nextLapses = prevLapses;

  if (q < 3) {
    nextReps = 0;
    nextIntervalDays = 0; // Due again immediately / same session
    nextLapses = prevLapses + 1;
  } else {
    nextReps = prevReps + 1;
    if (nextReps === 1) {
      nextIntervalDays = q === 5 ? 2 : 1;
    } else if (nextReps === 2) {
      nextIntervalDays = q === 3 ? 3 : q === 5 ? 8 : 6;
    } else {
      const multiplier = q === 3 ? Math.max(1.2, nextEf * 0.8) : q === 5 ? nextEf * 1.25 : nextEf;
      nextIntervalDays = Math.max(1, Math.round(prevInterval * multiplier));
    }
  }

  const nextReviewMs =
    nextIntervalDays === 0
      ? now.getTime() + 10 * 60 * 1000 // Return in 10 minutes
      : now.getTime() + nextIntervalDays * DAY_MS;

  return {
    id: params.id,
    lessonId: params.lessonId,
    kind: params.kind,
    easeFactor: nextEf,
    intervalDays: nextIntervalDays,
    repetitions: nextReps,
    lapses: nextLapses,
    lastQuality: q,
    lastReviewedAt: now.toISOString(),
    nextReviewAt: new Date(nextReviewMs).toISOString(),
  };
}

export function recordSrsReview(
  store: SrsStore,
  params: {
    id: string;
    lessonId: LessonId;
    kind: ReviewItemKind;
    quality: ReviewQuality;
    now?: Date;
  },
): SrsStore {
  const updated = computeSm2Next(store.cards[params.id], params);
  const nextStore: SrsStore = {
    ...store,
    cards: {
      ...store.cards,
      [params.id]: updated,
    },
  };
  saveSrsStore(nextStore);
  return nextStore;
}

export function markLessonStageComplete(
  store: SrsStore,
  lessonId: LessonId,
  stage: string,
): SrsStore {
  const existing = store.completedStages[lessonId] ?? [];
  if (existing.includes(stage)) return store;
  const nextStore: SrsStore = {
    ...store,
    completedStages: {
      ...store.completedStages,
      [lessonId]: [...existing, stage],
    },
  };
  saveSrsStore(nextStore);
  return nextStore;
}

export function isCardDue(state: SrsCardState | undefined, now = new Date()): boolean {
  if (!state) return true;
  return new Date(state.nextReviewAt).getTime() <= now.getTime();
}

export function getDueReviewItems(lessons: Lesson[], store: SrsStore, now = new Date()): DueReviewItem[] {
  const due: DueReviewItem[] = [];

  for (const lesson of lessons) {
    for (const fc of lesson.flashcards) {
      const st = store.cards[fc.id];
      if (!st || isCardDue(st, now)) {
        const overdueDays = st
          ? Math.max(0, Math.floor((now.getTime() - new Date(st.nextReviewAt).getTime()) / DAY_MS))
          : 0;
        due.push({
          id: fc.id,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          kind: 'flashcard',
          label: fc.frontQuestion,
          isNew: !st,
          overdueDays,
          state: st,
        });
      }
    }

    for (const q of lesson.quiz) {
      const st = store.cards[q.id];
      if (!st || isCardDue(st, now)) {
        const overdueDays = st
          ? Math.max(0, Math.floor((now.getTime() - new Date(st.nextReviewAt).getTime()) / DAY_MS))
          : 0;
        due.push({
          id: q.id,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          kind: 'quiz',
          label: q.question,
          isNew: !st,
          overdueDays,
          state: st,
        });
      }
    }
  }

  // Prioritize previously missed / overdue reviewed cards ahead of unseen cards
  return due.sort((a, b) => {
    if (a.isNew !== b.isNew) return a.isNew ? 1 : -1;
    return b.overdueDays - a.overdueDays;
  });
}

/**
 * Returns 0..100 mastery score for a single lesson combining stage progress and
 * SM-2 card retention strength (ease factor + successful repetitions).
 */
export function getLessonMastery(lesson: Lesson, store: SrsStore): number {
  const totalItems = lesson.flashcards.length + lesson.quiz.length;
  const stageCount = (store.completedStages[lesson.id] ?? []).length;
  const stageWeight = Math.min(1, stageCount / 4) * 30;

  if (totalItems === 0) return Math.round(stageWeight);

  let retentionSum = 0;
  const allIds = [
    ...lesson.flashcards.map((f) => f.id),
    ...lesson.quiz.map((q) => q.id),
  ];

  for (const id of allIds) {
    const st = store.cards[id];
    if (!st) continue;
    if (st.lastQuality === 1) {
      retentionSum += 0.25;
    } else {
      const repStrength = Math.min(1, 0.55 + st.repetitions * 0.18);
      const efBoost = Math.min(1, (st.easeFactor - 1.3) / 1.4);
      retentionSum += Math.min(1, repStrength * 0.8 + efBoost * 0.2);
    }
  }

  const srsWeight = (retentionSum / totalItems) * 70;
  return Math.min(100, Math.round(stageWeight + srsWeight));
}

export function getOverallMastery(lessons: Lesson[], store: SrsStore): number {
  if (lessons.length === 0) return 0;
  const sum = lessons.reduce((acc, l) => acc + getLessonMastery(l, store), 0);
  return Math.round(sum / lessons.length);
}

export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays <= 0) return 'In 10 min';
  if (intervalDays === 1) return 'Tomorrow';
  return `In ${intervalDays} days`;
}
