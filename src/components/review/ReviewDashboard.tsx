import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Code2,
  Compass,
  Download,
  Headphones,
  Play,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  Wifi,
} from 'lucide-react';
import type {
  CurriculumIndex,
  CurriculumStage,
  LessonId,
  LessonStage,
  LessonSummary,
} from '../../types/lesson';
import {
  buildAdaptiveSessionQueue,
  getAdaptiveLessonMasteryPercent,
  getStageMasteryPercent,
  type AdaptiveStore,
} from '../../lib/adaptiveEngine';
import { flattenLessons, getLessonSummaryMap } from '../../lib/curriculum';
import { getActiveVoiceLabel, type VoiceRuntimeStatus } from '../../lib/voiceManager';
import type { CompanionSettings } from '../../lib/companionStore';
import {
  formatRelativeSyncTime,
  type LastVisitedLesson,
  type SyncPreferences,
} from '../../lib/syncEngine';
import { RELEASES_URL } from '../../lib/appVersion';
import { MathFormula } from '../ui/MathFormula';
import { CompanionFigure } from '../companions/CompanionFigure';
import { InteractiveSkillTree } from '../tree/InteractiveSkillTree';
import { MemoryDecayHeatmap } from '../tree/MemoryDecayHeatmap';

export { RELEASES_URL };

interface ReviewDashboardProps {
  curriculum: CurriculumIndex;
  selectedStageNumber: number | null;
  onSelectStageNumber: (stageNum: number | null) => void;
  adaptiveStore: AdaptiveStore;
  lastVisited: LastVisitedLesson | null;
  voiceStatus: VoiceRuntimeStatus | null;
  companionSettings: CompanionSettings;
  syncPrefs: SyncPreferences;
  discoveredPeerCount: number;
  onOpenLesson: (lessonId: LessonId, stage?: LessonStage) => void;
  onStartCommuteChapter: (stage: CurriculumStage) => void;
  onOpenSettingsTab: (tab: 'voice' | 'sync' | 'companions' | 'about') => void;
}

function MasteryRing({
  percent,
  size = 56,
  stroke = 4.5,
}: {
  percent: number;
  size?: number;
  stroke?: number;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset =
    circumference - (Math.max(0, Math.min(100, percent)) / 100) * circumference;

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--ring-track)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={percent >= 75 ? 'var(--ok)' : 'var(--fg)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-semibold">{percent}%</span>
    </div>
  );
}

export function ReviewDashboard({
  curriculum,
  selectedStageNumber,
  onSelectStageNumber,
  adaptiveStore,
  lastVisited,
  voiceStatus,
  companionSettings,
  syncPrefs,
  discoveredPeerCount,
  onOpenLesson,
  onStartCommuteChapter,
  onOpenSettingsTab,
}: ReviewDashboardProps) {
  const allLessons = useMemo(() => flattenLessons(curriculum), [curriculum]);
  const lessonMap = useMemo(() => getLessonSummaryMap(curriculum), [curriculum]);

  const overallMastery = useMemo(
    () => getStageMasteryPercent(allLessons, adaptiveStore),
    [allLessons, adaptiveStore],
  );
  const adaptiveQueue = useMemo(
    () => buildAdaptiveSessionQueue(allLessons, adaptiveStore, new Date(), 6),
    [allLessons, adaptiveStore],
  );

  const prereqRefreshCount = adaptiveQueue.filter((q) => q.type === 'prereq-refresher').length;
  const overdueCount = adaptiveQueue.filter((q) => q.type === 'overdue-review').length;
  const totalDue = prereqRefreshCount + overdueCount;
  const voiceBadge = getActiveVoiceLabel(voiceStatus);

  const featuredLessons = useMemo(() => {
    return curriculum.featuredIds
      .map((id) => lessonMap.get(id))
      .filter((x): x is LessonSummary => Boolean(x));
  }, [lessonMap, curriculum.featuredIds]);

  const resumeTarget = lastVisited
    ? lessonMap.get(lastVisited.lessonId)
    : allLessons[0];

  const companionMood = totalDue > 0 ? 'warning' : overallMastery >= 50 ? 'celebrating' : 'idle';
  const shownCompanion = totalDue > 0 && companionSettings.activeCompanion === 'entropy'
    ? 'entropy'
    : companionSettings.activeCompanion;

  const companionPrompt =
    totalDue > 0
      ? `Review these ${totalDue} concept${totalDue > 1 ? 's' : ''} before entropy fades half your memory.`
      : lastVisited
        ? `Ready to pick up #${lastVisited.orderIndex} ${lastVisited.lessonTitle}, or explore any track below.`
        : `Pick any node in the ${curriculum.totalStages}-track Skill Tree—every chapter is open right away.`;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-28 lg:pb-12">
      {/* Prominent "Resume where you left off" + Companion Banner */}
      <section className="studio-card rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-muted)' }}>
              <span>Machine Learning by Utsav · {curriculum.totalStages} Tracks · {curriculum.totalLessons} Open Lessons</span>
              {discoveredPeerCount > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenSettingsTab('sync')}
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold normal-case"
                  style={{ borderColor: 'var(--ok)', backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
                >
                  <Wifi className="h-3 w-3" />
                  {discoveredPeerCount} Wi-Fi peer{discoveredPeerCount > 1 ? 's' : ''} nearby
                </button>
              )}
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Visual intuition and spoken geometry for machine learning.
            </h1>

            {/* Prominent Resume Card */}
            {resumeTarget && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--canvas-bg)' }}
              >
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
                    {lastVisited ? 'Resume where you left off' : 'Start Track 1'}
                  </div>
                  <div className="mt-0.5 truncate text-sm font-semibold sm:text-base">
                    #{resumeTarget.orderIndex} · {resumeTarget.title}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                    {resumeTarget.stageTitle}
                    {lastVisited ? ` · Stage: ${lastVisited.stage}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLesson(resumeTarget.id, lastVisited?.stage ?? 'intuition')
                    }
                    className="studio-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {lastVisited ? 'Resume' : 'Start Lesson'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCommuteChapter(curriculum.stages[0])}
                    className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    Commute
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <CompanionFigure
              companion={shownCompanion}
              displayMode={companionSettings.displayMode}
              mood={companionMood}
              message={companionPrompt}
              size="md"
              className="max-w-xs"
            />

            <div
              className="flex items-center gap-3.5 rounded-xl border px-4 py-3.5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
            >
              <MasteryRing percent={overallMastery} size={66} stroke={5} />
              <div>
                <div className="text-[10.5px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-muted)' }}>
                  Mastery
                </div>
                <div className="text-base font-semibold">{curriculum.totalLessons} Nodes</div>
                <button
                  type="button"
                  onClick={() => onOpenSettingsTab('sync')}
                  className="mt-0.5 text-[11px] underline-offset-2 hover:underline"
                  style={{ color: 'var(--fg-faint)' }}
                >
                  {syncPrefs.lastSyncedPeerName
                    ? `Synced · ${formatRelativeSyncTime(syncPrefs.lastSyncedAt)}`
                    : 'Wi-Fi & Cloud Sync'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Flagship Walkthroughs */}
      {selectedStageNumber === null && featuredLessons.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-xl font-semibold">Flagship Visual Walkthroughs</h2>
            <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
              Narrated geometric sandboxes with interactive formula sliders &amp; optional Python labs
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {featuredLessons.map((lesson) => {
              const mastery = getAdaptiveLessonMasteryPercent(lesson, adaptiveStore);
              return (
                <article
                  key={lesson.id}
                  className="studio-card studio-card-interactive flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div
                          className="text-[11px] font-semibold tracking-wider uppercase"
                          style={{ color: 'var(--fg-muted)' }}
                        >
                          #{lesson.orderIndex} · {lesson.analogyTitle}
                        </div>
                        <h3 className="mt-1 text-lg font-semibold">{lesson.title}</h3>
                      </div>
                      <MasteryRing percent={mastery} size={46} stroke={4} />
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                      {lesson.subtitle}
                    </p>
                    <div
                      className="mt-3 overflow-x-auto rounded-lg border px-2.5 py-2 text-center"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--canvas-bg)' }}
                    >
                      <MathFormula latex={lesson.coreEquationLatex} className="text-xs" />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson.id, 'intuition')}
                      className="studio-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Listen
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson.id, 'explore')}
                      className="studio-btn-secondary inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Sandbox
                    </button>
                    {lesson.hasPythonLab && (
                      <button
                        type="button"
                        onClick={() => onOpenLesson(lesson.id, 'python')}
                        className="studio-btn-secondary inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold"
                        aria-label={`Open Python lab for ${lesson.title}`}
                        title="Optional Python lab"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Adaptive Two-Pane Layout: Interactive Skill Tree + Memory Decay Heatmap & Adaptive Queue */}
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr] xl:items-start">
        <InteractiveSkillTree
          curriculum={curriculum}
          selectedStageNumber={selectedStageNumber}
          onSelectStageNumber={onSelectStageNumber}
          adaptiveStore={adaptiveStore}
          lastVisited={lastVisited}
          companionSettings={companionSettings}
          onOpenLesson={onOpenLesson}
          onStartCommuteChapter={onStartCommuteChapter}
        />

        <aside className="space-y-4">
          {/* Memory Decay Heatmap */}
          <MemoryDecayHeatmap
            curriculum={curriculum}
            adaptiveStore={adaptiveStore}
            onOpenLesson={onOpenLesson}
          />

          {/* Today's Adaptive Session */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Today&apos;s Adaptive Session</h2>
                <p className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                  Refreshers, overdue SM-2 reviews &amp; next lessons
                </p>
              </div>
              <span
                className="rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--fg)' }}
              >
                {adaptiveQueue.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {adaptiveQueue.map((item) => {
                const isPrereq = item.type === 'prereq-refresher';
                const isOverdue = item.type === 'overdue-review';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenLesson(item.lessonId, item.targetStage)}
                    className="studio-card studio-card-interactive flex w-full flex-col gap-1.5 rounded-xl p-3.5 text-left"
                    style={{
                      borderColor: isPrereq ? 'var(--warn)' : 'var(--border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{
                          color: isPrereq
                            ? 'var(--warn)'
                            : isOverdue
                              ? 'var(--fg)'
                              : 'var(--fg-muted)',
                        }}
                      >
                        {isPrereq ? (
                          <AlertCircle className="h-3 w-3" />
                        ) : isOverdue ? (
                          <RefreshCw className="h-3 w-3" />
                        ) : (
                          <Compass className="h-3 w-3" />
                        )}
                        {isPrereq
                          ? 'Recommended Refresh'
                          : isOverdue
                            ? 'Overdue Review'
                            : 'Next Progressive'}
                      </span>
                      <span className="font-mono" style={{ color: 'var(--fg-faint)' }}>
                        #{item.orderIndex} · {item.masteryPercent}%
                      </span>
                    </div>
                    <p className="text-sm font-semibold">{item.lessonTitle}</p>
                    <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--fg-muted)' }}>
                      <span className="line-clamp-1">{item.reason}</span>
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold" style={{ color: 'var(--fg)' }}>
                        Start <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Offline Voice & Sync Quick Actions */}
          <div className="studio-card space-y-3 rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: 'var(--fg-faint)' }}>
                  Voice &amp; Cross-Device Sync
                </div>
                <h3 className="mt-1 text-base font-semibold">{voiceBadge.label}</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  {syncPrefs.lastSyncedPeerName
                    ? `Synced with ${syncPrefs.lastSyncedPeerName} · ${formatRelativeSyncTime(syncPrefs.lastSyncedAt)}`
                    : 'Pair desktop & Android on Home Wi-Fi or link a Google Drive / OneDrive folder.'}
                </p>
              </div>
              <Headphones
                className="h-4 w-4 shrink-0"
                style={{ color: voiceBadge.isNeural ? 'var(--ok)' : 'var(--fg-muted)' }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenSettingsTab('voice')}
                className="studio-btn-secondary inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Voices
              </button>
              <button
                type="button"
                onClick={() => onOpenSettingsTab('sync')}
                className="studio-btn-secondary inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <Wifi className="h-3.5 w-3.5" />
                Sync &amp; Backup
              </button>
            </div>
          </div>

          {/* Native Multi-Platform Releases */}
          <div className="studio-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold">Native Offline Installers</h3>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--fg-muted)' }}>
                  Full offline packages with native Sherpa-ONNX &amp; Home Wi-Fi sync for Android (.apk), Windows (.exe), macOS (.dmg), and Linux (.AppImage / .deb).
                </p>
              </div>
              <Download className="h-4 w-4 shrink-0" style={{ color: 'var(--fg-muted)' }} />
            </div>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn-secondary mt-3.5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Download Latest Release
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
