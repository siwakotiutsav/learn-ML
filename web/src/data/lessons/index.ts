import type { Lesson, LessonId } from '../../types/lesson';
import { attentionTransformersLesson } from './attention-transformers';
import { biasVarianceLesson } from './bias-variance';
import { gradientDescentLesson } from './gradient-descent';

export const STARTER_LESSONS: Lesson[] = [
  gradientDescentLesson,
  biasVarianceLesson,
  attentionTransformersLesson,
];

export function getLessonById(id: LessonId): Lesson {
  return STARTER_LESSONS.find((l) => l.id === id) ?? STARTER_LESSONS[0];
}
