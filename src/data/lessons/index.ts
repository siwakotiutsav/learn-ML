import type { Lesson, LessonId } from '../../types/lesson';
import { attentionMechanismLesson } from './attention-mechanism';
import { biasVarianceLesson } from './bias-variance';
import { gradientDescentLesson } from './gradient-descent';

export const STARTER_LESSONS: Lesson[] = [
  gradientDescentLesson,
  biasVarianceLesson,
  attentionMechanismLesson,
];

export function getLessonById(id: LessonId): Lesson {
  return STARTER_LESSONS.find((l) => l.id === id) ?? STARTER_LESSONS[0];
}
