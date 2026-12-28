import { useMemo } from 'react';
import type { CurriculumIndex, LessonId, LessonStage } from '../../types/lesson';
import {
  getEffectiveConceptState,
  isCardDue,
  type AdaptiveStore,
} from '../../lib/adaptiveEngine';

interface MemoryDecayHeatmapProps {
  curriculum: CurriculumIndex;
  adaptiveStore: AdaptiveStore;
  onOpenLesson: (lessonId: LessonId, stage?: LessonStage) => void;
}

export function MemoryDecayHeatmap({
  curriculum,
  adaptiveStore,
  onOpenLesson,
}: MemoryDecayHeatmapProps) {
  const now = useMemo(() => new Date(), [adaptiveStore]);

  const stats = useMemo(() => {
    let fresh = 0;
    let fading = 0;
    let due = 0;
    for (const stage of curriculum.stages) {
      for (const lesson of stage.lessons) {
        const concept = adaptiveStore.concepts[lesson.id];
        if (!concept || (concept.attempts === 0 && concept.masteryScore === 0)) continue;
        const eff = getEffectiveConceptState(concept, now);
        const cardDue = [...lesson.flashcards, ...lesson.quizzes].some((item) => {
          const st = adaptiveStore.cards[item.id];
          return Boolean(st && isCardDue(st, now));
        });
        if (concept.flaggedByDependent || cardDue || eff.decayRatio < 0.65) due++;
        else if (eff.masteryScore >= 0.65) fresh++;
        else fading++;
      }
    }
    return { fresh, fading, due };
  }, [curriculum, adaptiveStore, now]);

  return (
    <section className="studio-card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Memory Decay Heatmap</h3>
          <p className="text-[11px]" style={{ color: 'var(--fg-muted)' }}>
            Brightness reflects live SM-2 memory strength across all {curriculum.totalLessons} lessons. Tap any cell to open.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[10.5px] font-mono" style={{ color: 'var(--fg-muted)' }}>
          <span>{stats.fresh} fresh</span>
          <span>·</span>
          <span>{stats.fading} fading</span>
          {stats.due > 0 && (
            <>
              <span>·</span>
              <span style={{ color: 'var(--warn)' }}>{stats.due} due</span>
            </>
          )}
        </div>
      </div>

      <div className="mt-3.5 space-y-2.5">
        {curriculum.stages.map((stage) => (
          <div key={stage.stageId} className="space-y-1">
            <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--fg-faint)' }}>
              <span className="font-semibold uppercase">Track {stage.stageNumber}</span>
              <span className="font-mono">{stage.lessons.length}</span>
            </div>
            <div className="flex flex-wrap gap-1">
              {stage.lessons.map((lesson) => {
                const concept = adaptiveStore.concepts[lesson.id];
                const eff = getEffectiveConceptState(concept, now);
                const strength = concept ? eff.masteryScore : 0;
                const isDue =
                  Boolean(concept?.flaggedByDependent) ||
                  (Boolean(concept) && concept!.attempts > 0 && eff.decayRatio < 0.65);

                // Monochrome brightness scale (0 unseen -> 1 bright fresh memory)
                const opacity = strength <= 0 ? 0.08 : Math.min(1, 0.25 + strength * 0.75);
                const pct = Math.round(strength * 100);

                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onOpenLesson(lesson.id, isDue ? 'recall' : 'intuition')}
                    title={`#${lesson.orderIndex} ${lesson.title} · ${pct}% memory${isDue ? ' (Refresher due)' : ''}`}
                    aria-label={`Open #${lesson.orderIndex} ${lesson.title}, memory strength ${pct}%`}
                    className="h-3.5 w-3.5 rounded-[3px] border transition hover:scale-125 focus:outline-none"
                    style={{
                      backgroundColor: isDue ? 'var(--warn)' : 'var(--fg)',
                      opacity: isDue ? 0.85 : opacity,
                      borderColor: isDue ? 'var(--warn)' : 'var(--border-strong)',
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Minimal Legend */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[10.5px]" style={{ borderColor: 'var(--border)', color: 'var(--fg-faint)' }}>
        <div className="flex items-center gap-1.5">
          <span>Unseen</span>
          {[0.08, 0.35, 0.65, 1].map((op, i) => (
            <span
              key={i}
              className="inline-block h-3 w-3 rounded-[2px] border"
              style={{
                backgroundColor: 'var(--fg)',
                opacity: op,
                borderColor: 'var(--border-strong)',
              }}
            />
          ))}
          <span>Fresh</span>
        </div>
        <div className="flex items-center gap-1.5" style={{ color: 'var(--warn)' }}>
          <span className="inline-block h-3 w-3 rounded-[2px]" style={{ backgroundColor: 'var(--warn)' }} />
          <span>Decay / Due</span>
        </div>
      </div>
    </section>
  );
}
