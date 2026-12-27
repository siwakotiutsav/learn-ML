import type { CurriculumIndex, Lesson, LessonId, LessonSummary, MediaManifest } from '../types/lesson';
import { assetUrl } from './assetUrl';

let cachedCurriculum: CurriculumIndex | null = null;
let cachedMediaManifest: MediaManifest | null = null;
const cachedLessons = new Map<string, Lesson>();

export async function loadCurriculumIndex(): Promise<CurriculumIndex> {
  if (cachedCurriculum) return cachedCurriculum;
  const res = await fetch(assetUrl('data/curriculum.json'));
  if (!res.ok) {
    throw new Error(`Failed to load curriculum index (HTTP ${res.status})`);
  }
  const data = (await res.json()) as CurriculumIndex;
  // Guarantee strict ascending orderIndex inside every stage
  data.stages = [...data.stages]
    .sort((a, b) => a.stageNumber - b.stageNumber)
    .map((st) => ({
      ...st,
      lessons: [...st.lessons].sort((a, b) => a.orderIndex - b.orderIndex),
    }));
  cachedCurriculum = data;
  return data;
}

export async function loadLessonById(lessonId: string): Promise<Lesson> {
  const hit = cachedLessons.get(lessonId);
  if (hit) return hit;

  const res = await fetch(assetUrl(`data/lessons/${lessonId}.json`));
  if (!res.ok) {
    throw new Error(`Failed to load lesson "${lessonId}" (HTTP ${res.status})`);
  }
  const lesson = (await res.json()) as Lesson;
  cachedLessons.set(lessonId, lesson);
  return lesson;
}

export async function loadMediaManifest(): Promise<MediaManifest> {
  if (cachedMediaManifest) return cachedMediaManifest;
  try {
    const res = await fetch(assetUrl('media-manifest.json'));
    if (!res.ok) return { audio: [], videos: [] };
    const manifest = (await res.json()) as MediaManifest;
    cachedMediaManifest = {
      audio: manifest.audio ?? [],
      videos: manifest.videos ?? [],
    };
    return cachedMediaManifest;
  } catch {
    return { audio: [], videos: [] };
  }
}

export function flattenLessons(index: CurriculumIndex): LessonSummary[] {
  return index.stages
    .flatMap((stage) => stage.lessons)
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

export function getLessonSummaryMap(index: CurriculumIndex): Map<LessonId, LessonSummary> {
  const map = new Map<LessonId, LessonSummary>();
  for (const lesson of flattenLessons(index)) {
    map.set(lesson.id, lesson);
  }
  return map;
}

export function getAdjacentLessons(
  index: CurriculumIndex,
  lessonId: LessonId,
): { prev: LessonSummary | null; next: LessonSummary | null } {
  const ordered = flattenLessons(index);
  const idx = ordered.findIndex((l) => l.id === lessonId);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? ordered[idx - 1] : null,
    next: idx + 1 < ordered.length ? ordered[idx + 1] : null,
  };
}
