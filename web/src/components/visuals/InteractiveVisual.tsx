import type { LessonId } from '../../types/lesson';
import { AttentionTransformersVisual } from './AttentionTransformersVisual';
import { BiasVarianceVisual } from './BiasVarianceVisual';
import { GradientDescentVisual } from './GradientDescentVisual';

interface InteractiveVisualProps {
  lessonId: LessonId;
  mode: 'narration' | 'sandbox';
  visualPhase: number;
  currentTime?: number;
}

export function InteractiveVisual({
  lessonId,
  mode,
  visualPhase,
  currentTime,
}: InteractiveVisualProps) {
  switch (lessonId) {
    case 'gradient-descent':
      return (
        <GradientDescentVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
        />
      );
    case 'bias-variance':
      return (
        <BiasVarianceVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
        />
      );
    case 'attention-transformers':
      return (
        <AttentionTransformersVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
        />
      );
  }
}
