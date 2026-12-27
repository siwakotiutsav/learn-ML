import type { CurriculumIndex, Lesson, LessonSummary, MediaManifest } from '../types/lesson';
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
  return index.modules.flatMap((m) => m.lessons);
}
