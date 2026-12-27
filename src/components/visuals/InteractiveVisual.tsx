import type { LessonId } from '../../types/lesson';
import { AttentionMechanismVisual } from './AttentionMechanismVisual';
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
    case 'attention-mechanism':
      return (
        <AttentionMechanismVisual
          mode={mode}
          visualPhase={visualPhase}
          currentTime={currentTime}
        />
      );
  }
}
