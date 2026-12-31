import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Download,
  Headphones,
  LayoutGrid,
  Moon,
  Settings2,
  Sun,
} from 'lucide-react';
import type {
  CurriculumIndex,
  CurriculumStage,
  Lesson,
  LessonId,
  LessonStage,
  MediaManifest,
  PythonQuizQuestion,
  ScenarioQuizQuestion,
  VisualFlashcard,
} from './types/lesson';
import {
  flattenLessons,
  getAdjacentLessons,
  getLessonSummaryMap,
  loadCurriculumIndex,
  loadLessonById,
  loadMediaManifest,
} from './lib/curriculum';
import {
  createEmptyAdaptiveStore,
  getStageMasteryPercent,
  loadAdaptiveStore,
  markAdaptiveStageComplete,
  recordAdaptiveAttempt,
  saveAdaptiveStore,
  type AdaptiveAttemptResult,
  type AdaptiveStore,
  type ReviewQuality,
} from './lib/adaptiveEngine';
import {
  refreshVoiceStatus,
  subscribeVoiceStatus,
  warmUpVoiceModel,
  type VoiceRuntimeStatus,
} from './lib/voiceManager';
import {
  loadCompanionSettings,
  saveCompanionSettings,
  type CompanionSettings,
} from './lib/companionStore';
import {
  buildProgressPayload,
  loadLastVisited,
  loadSyncPreferences,
  mergeProgressPayloads,
  parseProgressJson,
  pushProgressToLanSync,
  saveLastVisited,
  saveSyncPreferences,
  startLanSyncService,
  stopLanSyncService,
  subscribeLanSyncEvents,
  syncLinkedCloudFolder,
  type LastVisitedLesson,
  type MlProgressPayload,
  type SyncPreferences,
} from './lib/syncEngine';
import { APP_VERSION, RELEASES_URL } from './lib/appVersion';
import { applyTheme, loadInitialTheme, type AppTheme } from './lib/theme';
import { LessonPlayer } from './components/player/LessonPlayer';
import { CommuteAudioMode } from './components/player/CommuteAudioMode';
import { ReviewDashboard } from './components/review/ReviewDashboard';
import { SettingsHub, type SettingsTab } from './components/settings/SettingsHub';

type ActiveView = 'dashboard' | 'lesson' | 'commute' | 'settings';

export function App() {
  const [theme, setTheme] = useState<AppTheme>(() => loadInitialTheme());
  const [adaptiveStore, setAdaptiveStore] = useState<AdaptiveStore>(() => loadAdaptiveStore());
  const [companionSettings, setCompanionSettings] = useState<CompanionSettings>(() =>
    loadCompanionSettings(),
  );
  const [syncPrefs, setSyncPrefs] = useState<SyncPreferences>(() => loadSyncPreferences());
  const [lastVisited, setLastVisited] = useState<LastVisitedLesson | null>(() => loadLastVisited());
  const [discoveredPeerCount, setDiscoveredPeerCount] = useState(0);

  const [curriculum, setCurriculum] = useState<CurriculumIndex | null>(null);
  const [mediaManifest, setMediaManifest] = useState<MediaManifest>({ audio: [], videos: [] });
  const [voiceStatus, setVoiceStatus] = useState<VoiceRuntimeStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [view, setView] = useState<ActiveView>('dashboard');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('voice');
  const [commuteStageNumber, setCommuteStageNumber] = useState<number>(1);
  const [selectedStageNumber, setSelectedStageNumber] = useState<number | null>(null);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [loadingLesson, setLoadingLesson] = useState<boolean>(false);
  const [initialStage, setInitialStage] = useState<LessonStage>('intuition');

  const localPayload = useMemo(
    () =>
      buildProgressPayload({
        adaptiveStore,
        companionSettings,
        lastVisited,
        deviceName: syncPrefs.deviceName,
      }),
    [adaptiveStore, companionSettings, lastVisited, syncPrefs.deviceName],
  );
  const payloadRef = useRef(localPayload);
  payloadRef.current = localPayload;

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const unsub = subscribeVoiceStatus(setVoiceStatus);
    void refreshVoiceStatus()
      .then((st) => {
        if (st.runtimeAvailable && st.activeModelId) {
          void warmUpVoiceModel(st.activeModelId);
        }
      })
      .catch(() => {});
    return unsub;
  }, []);

  // Apply conflict-free merged progress coming from Wi-Fi peer, Cloud Folder, or JSON import
  const handleApplyMergedPayload = useCallback(
    (merged: MlProgressPayload, sourceLabel: string) => {
      saveAdaptiveStore(merged.adaptiveStore);
      setAdaptiveStore(merged.adaptiveStore);
      if (merged.companionSettings) {
        saveCompanionSettings(merged.companionSettings);
        setCompanionSettings(merged.companionSettings);
      }
      if (merged.lastVisited) {
        saveLastVisited(merged.lastVisited);
        setLastVisited(merged.lastVisited);
      }
      setSyncPrefs((prev) => {
        const next: SyncPreferences = {
          ...prev,
          lastSyncedPeerName: sourceLabel,
          lastSyncedAt: new Date().toISOString(),
        };
        saveSyncPreferences(next);
        return next;
      });
    },
    [],
  );

  // Automatic Same-Wi-Fi LAN Sync lifecycle (Desktop mDNS <-> Android NSD)
  useEffect(() => {
    const unsub = subscribeLanSyncEvents((evt) => {
      if (evt.status) {
        setDiscoveredPeerCount(evt.status.discoveredPeers.length);
      }
      if (evt.type === 'progress-received' && evt.remoteJson) {
        try {
          const remote = parseProgressJson(evt.remoteJson);
          const { merged } = mergeProgressPayloads(payloadRef.current, remote);
          handleApplyMergedPayload(merged, evt.peerName || remote.deviceName);
        } catch {
          // Ignore malformed peer packet
        }
      }
    });

    if (syncPrefs.autoSyncWifi) {
      void startLanSyncService({
        payload: payloadRef.current,
        autoSync: true,
      })
        .then((st) => setDiscoveredPeerCount(st.discoveredPeers.length))
        .catch(() => {});
    } else {
      void stopLanSyncService().catch(() => {});
    }

    return () => {
      unsub();
    };
  }, [syncPrefs.autoSyncWifi, handleApplyMergedPayload]);

  // Push local progress updates automatically to LAN peers & linked Cloud Folder
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (syncPrefs.autoSyncWifi) {
        void pushProgressToLanSync(localPayload);
      }
      void syncLinkedCloudFolder(localPayload);
    }, 800);
    return () => window.clearTimeout(t);
  }, [localPayload, syncPrefs.autoSyncWifi]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadCurriculumIndex(), loadMediaManifest()])
      .then(([idx, media]) => {
        if (cancelled) return;
        setCurriculum(idx);
        setMediaManifest(media);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load curriculum.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allLessons = useMemo(
    () => (curriculum ? flattenLessons(curriculum) : []),
    [curriculum],
  );
  const lessonMap = useMemo(
    () => (curriculum ? getLessonSummaryMap(curriculum) : new Map()),
    [curriculum],
  );

  const adjacent = useMemo(
    () =>
      curriculum && activeLesson
        ? getAdjacentLessons(curriculum, activeLesson.id)
        : { prev: null, next: null },
    [curriculum, activeLesson],
  );

  const currentChapter = useMemo(() => {
    if (!curriculum) return null;
    const targetNum =
      activeLesson?.stageNumber ?? selectedStageNumber ?? curriculum.stages[0]?.stageNumber ?? 1;
    return curriculum.stages.find((s) => s.stageNumber === targetNum) ?? curriculum.stages[0] ?? null;
  }, [curriculum, activeLesson, selectedStageNumber]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleOpenSettingsTab = useCallback((tab: SettingsTab) => {
    setSettingsTab(tab);
    setView('settings');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartCommuteChapter = useCallback((stage: CurriculumStage) => {
    setCommuteStageNumber(stage.stageNumber);
    setView('commute');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenLesson = useCallback((id: LessonId, stage: LessonStage = 'intuition') => {
    setLoadingLesson(true);
    setInitialStage(stage);
    setView('lesson');
    loadLessonById(id)
      .then((lesson) => {
        setActiveLesson(lesson);
        setLoadingLesson(false);
        const visited: LastVisitedLesson = {
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          stageNumber: lesson.stageNumber,
          stageTitle: lesson.stageTitle,
          orderIndex: lesson.orderIndex,
          stage,
          updatedAt: new Date().toISOString(),
        };
        saveLastVisited(visited);
        setLastVisited(visited);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch((err: unknown) => {
        setLoadError(err instanceof Error ? err.message : `Unable to open lesson ${id}`);
        setLoadingLesson(false);
      });
  }, []);

  const handleStageChange = useCallback(
    (nextStage: LessonStage) => {
      if (!activeLesson) return;
      const visited: LastVisitedLesson = {
        lessonId: activeLesson.id,
        lessonTitle: activeLesson.title,
        stageNumber: activeLesson.stageNumber,
        stageTitle: activeLesson.stageTitle,
        orderIndex: activeLesson.orderIndex,
        stage: nextStage,
        updatedAt: new Date().toISOString(),
      };
      saveLastVisited(visited);
      setLastVisited(visited);
    },
    [activeLesson],
  );

  const handleRateFlashcard = useCallback(
    (card: VisualFlashcard, quality: ReviewQuality) => {
      setAdaptiveStore((prev) => {
        const res = recordAdaptiveAttempt(prev, {
          id: card.id,
          lessonId: card.lessonId,
          kind: 'flashcard',
          quality,
          responseMs: quality === 5 ? 4500 : quality === 4 ? 7500 : 12000,
          errorTag: quality === 1 ? 'flashcard-recall-lapse' : undefined,
          lessonMap,
        });
        return res.store;
      });
    },
    [lessonMap],
  );

  const handleRecordCodeQuiz = useCallback(
    (q: PythonQuizQuestion, quality: ReviewQuality) => {
      setAdaptiveStore((prev) => {
        const res = recordAdaptiveAttempt(prev, {
          id: q.id,
          lessonId: q.lessonId,
          kind: 'quiz',
          quality,
          responseMs: 8000,
          errorTag: q.errorTag,
          lessonMap,
        });
        return res.store;
      });
    },
    [lessonMap],
  );

  const handleRecordQuiz = useCallback(
    (
      q: ScenarioQuizQuestion,
      quality: ReviewQuality,
      responseMs: number,
    ): AdaptiveAttemptResult => {
      const result = recordAdaptiveAttempt(adaptiveStore, {
        id: q.id,
        lessonId: q.lessonId,
        kind: 'quiz',
        quality,
        responseMs,
        errorTag: q.errorTag,
        lessonMap,
      });
      setAdaptiveStore(result.store);
      return result;
    },
    [adaptiveStore, lessonMap],
  );

  const handleCompleteStage = useCallback(
    (stage: LessonStage) => {
      if (!activeLesson) return;
      setAdaptiveStore((prev) => markAdaptiveStageComplete(prev, activeLesson.id, stage));
    },
    [activeLesson],
  );

  const handleUpdateCompanionSettings = useCallback((next: CompanionSettings) => {
    saveCompanionSettings(next);
    setCompanionSettings(next);
  }, []);

  const handleUpdateSyncPrefs = useCallback((next: SyncPreferences) => {
    saveSyncPreferences(next);
    setSyncPrefs(next);
  }, []);

  const handleResetAdaptiveProgress = useCallback(() => {
    const empty = createEmptyAdaptiveStore();
    saveAdaptiveStore(empty);
    setAdaptiveStore(empty);
  }, []);

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--bg)', color: 'var(--fg)' }}>
      {/* Tablet & Desktop Persistent Navigation Rail */}
      <aside
        className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r p-4 lg:flex"
        style={{
          borderColor: 'var(--border)',
          backgroundColor: 'var(--surface)',
          paddingTop: 'max(1rem, env(safe-area-inset-top))',
          paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <button
            type="button"
            onClick={() => {
              setView('dashboard');
              setSelectedStageNumber(null);
            }}
            className="flex items-center gap-3 px-1 text-left"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-editorial text-base font-bold"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg)',
                color: 'var(--fg)',
              }}
            >
              ML
            </span>
            <div className="min-w-0">
              <div className="truncate font-editorial text-base font-semibold leading-tight">
                Machine Learning
              </div>
              <div className="text-xs" style={{ color: 'var(--fg-muted)' }}>
                by Utsav · v{APP_VERSION}
              </div>
            </div>
          </button>

          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => {
                setView('dashboard');
                setSelectedStageNumber(null);
              }}
              className="flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition"
              style={{
                backgroundColor:
                  view === 'dashboard' && selectedStageNumber === null
                    ? 'var(--surface-subtle)'
                    : 'transparent',
                color:
                  view === 'dashboard' && selectedStageNumber === null
                    ? 'var(--fg)'
                    : 'var(--fg-muted)',
              }}
            >
              <span className="inline-flex items-center gap-2.5">
                <LayoutGrid className="h-4 w-4" />
                Skill Tree
              </span>
              {curriculum && (
                <span
                  className="rounded-full px-2 py-0.5 font-mono text-[11px]"
                  style={{ backgroundColor: 'var(--bg)', color: 'var(--fg-muted)' }}
                >
                  {curriculum.totalLessons}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setCommuteStageNumber(currentChapter?.stageNumber ?? 1);
                setView('commute');
              }}
              className="flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition"
              style={{
                backgroundColor: view === 'commute' ? 'var(--surface-subtle)' : 'transparent',
                color: view === 'commute' ? 'var(--fg)' : 'var(--fg-muted)',
              }}
            >
              <Headphones className="h-4 w-4" />
              Commute Audio
            </button>

            <button
              type="button"
              onClick={() => handleOpenSettingsTab('voice')}
              className="flex min-h-[42px] w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition"
              style={{
                backgroundColor: view === 'settings' ? 'var(--surface-subtle)' : 'transparent',
                color: view === 'settings' ? 'var(--fg)' : 'var(--fg-muted)',
              }}
            >
              <span className="inline-flex items-center gap-2.5">
                <Settings2 className="h-4 w-4" />
                Settings
              </span>
              {discoveredPeerCount > 0 && (
                <span
                  className="rounded-full px-1.5 py-0.5 font-mono text-[10px]"
                  style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
                >
                  {discoveredPeerCount}
                </span>
              )}
            </button>
          </nav>

          {/* 5 Connected Skill Tree Tracks */}
          {curriculum && (
            <div className="flex min-h-0 flex-1 flex-col border-t pt-3" style={{ borderColor: 'var(--border)' }}>
              <div
                className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider uppercase"
                style={{ color: 'var(--fg-faint)' }}
              >
                {curriculum.totalStages} Skill Tracks
              </div>
              <div className="flex-1 space-y-1 overflow-y-auto pr-1">
                {curriculum.stages.map((st) => {
                  const isActive =
                    (view === 'dashboard' && selectedStageNumber === st.stageNumber) ||
                    (view === 'lesson' && activeLesson?.stageNumber === st.stageNumber);
                  const stMastery = getStageMasteryPercent(st.lessons, adaptiveStore);
                  return (
                    <button
                      key={st.stageId}
                      type="button"
                      onClick={() => {
                        setView('dashboard');
                        setSelectedStageNumber(st.stageNumber);
                      }}
                      className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition"
                      style={{
                        backgroundColor: isActive ? 'var(--surface-subtle)' : 'transparent',
                        color: isActive ? 'var(--fg)' : 'var(--fg-muted)',
                      }}
                    >
                      <span className="truncate">{st.title.replace(/^Stage \d+ — /, `${st.stageNumber}. `)}</span>
                      <span className="shrink-0 font-mono text-[10.5px] opacity-75">
                        {stMastery > 0 ? `${stMastery}%` : st.lessons.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Rail Actions */}
        <div className="mt-3 space-y-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
          <button
            type="button"
            onClick={toggleTheme}
            className="studio-btn-secondary flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold"
            aria-label="Toggle Pitch Black and Pure White theme"
          >
            <span className="inline-flex items-center gap-2">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === 'dark' ? 'Pure White Mode' : 'Pitch Black Mode'}
            </span>
          </button>

          <a
            href={RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[36px] w-full items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium transition"
            style={{ color: 'var(--fg-muted)' }}
          >
            <Download className="h-3.5 w-3.5" />
            Installers &amp; Releases
          </a>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone & Portrait Tablet Header with Safe-Area Padding */}
        <header
          className="safe-header sticky top-0 z-30 flex items-center justify-between gap-2 border-b pb-3 lg:hidden"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg)' }}
        >
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="flex min-h-[44px] min-w-0 items-center gap-2.5 text-left"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-editorial text-sm font-bold"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface)' }}
            >
              ML
            </span>
            <span className="truncate font-editorial text-base font-semibold">
              Machine Learning by Utsav
            </span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="studio-btn-secondary inline-flex min-h-[44px] shrink-0 touch-manipulation items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold active:scale-[0.97]"
            aria-label="Toggle Pitch Black and Pure White theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === 'dark' ? 'White' : 'Black'}</span>
          </button>
        </header>

        <main className="flex-1 px-4 pt-5 sm:px-6 lg:px-8 lg:pt-8">
          {loadError ? (
            <div className="studio-card mx-auto max-w-lg rounded-2xl p-6 text-center">
              <p className="text-sm font-semibold" style={{ color: 'var(--danger)' }}>
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="studio-btn-primary mt-4 min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Reload Studio
              </button>
            </div>
          ) : !curriculum || loadingLesson ? (
            <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-3 text-center">
              <div
                className="h-6 w-6 animate-spin rounded-full border-2 border-t-transparent"
                style={{ borderColor: 'var(--border-strong)', borderTopColor: 'var(--fg)' }}
              />
              <p className="text-xs font-medium" style={{ color: 'var(--fg-muted)' }}>
                {loadingLesson ? 'Loading intuition studio...' : 'Loading Skill Tree...'}
              </p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {view === 'settings' ? (
                <motion.div
                  key="settings-hub"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <SettingsHub
                    initialTab={settingsTab}
                    adaptiveStore={adaptiveStore}
                    totalLessons={curriculum.totalLessons}
                    currentChapter={currentChapter}
                    companionSettings={companionSettings}
                    onUpdateCompanionSettings={handleUpdateCompanionSettings}
                    syncPrefs={syncPrefs}
                    onUpdateSyncPrefs={handleUpdateSyncPrefs}
                    localPayload={localPayload}
                    onApplyMergedPayload={handleApplyMergedPayload}
                    onResetAdaptiveProgress={handleResetAdaptiveProgress}
                  />
                </motion.div>
              ) : view === 'commute' ? (
                <motion.div
                  key="commute-audio"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <CommuteAudioMode
                    curriculum={curriculum}
                    initialStageNumber={commuteStageNumber}
                    mediaManifest={mediaManifest}
                    onOpenVoiceSettings={() => handleOpenSettingsTab('voice')}
                    onBack={() => setView('dashboard')}
                  />
                </motion.div>
              ) : view === 'lesson' && activeLesson ? (
                <motion.div
                  key={`lesson-${activeLesson.id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <LessonPlayer
                    lesson={activeLesson}
                    totalLessons={curriculum.totalLessons}
                    prevLesson={adjacent.prev}
                    nextLesson={adjacent.next}
                    lessonMap={lessonMap}
                    mediaManifest={mediaManifest}
                    initialStage={initialStage}
                    adaptiveStore={adaptiveStore}
                    companionSettings={companionSettings}
                    onRateFlashcard={handleRateFlashcard}
                    onRecordCodeQuiz={handleRecordCodeQuiz}
                    onRecordQuiz={handleRecordQuiz}
                    onCompleteStage={handleCompleteStage}
                    onStageChange={handleStageChange}
                    onNavigateLesson={handleOpenLesson}
                    onOpenVoiceSettings={() => handleOpenSettingsTab('voice')}
                    onBackToDashboard={() => setView('dashboard')}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="dashboard"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <ReviewDashboard
                    curriculum={curriculum}
                    selectedStageNumber={selectedStageNumber}
                    onSelectStageNumber={setSelectedStageNumber}
                    adaptiveStore={adaptiveStore}
                    lastVisited={lastVisited}
                    voiceStatus={voiceStatus}
                    companionSettings={companionSettings}
                    syncPrefs={syncPrefs}
                    discoveredPeerCount={discoveredPeerCount}
                    onOpenLesson={handleOpenLesson}
                    onStartCommuteChapter={handleStartCommuteChapter}
                    onOpenSettingsTab={handleOpenSettingsTab}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </main>

        {/* Mobile & Portrait Tablet Bottom Bar with Safe-Area Insets */}
        <nav
          aria-label="Mobile Navigation"
          className="safe-bottom-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t pt-1.5 lg:hidden"
          style={{
            borderColor: 'var(--border)',
            backgroundColor: 'var(--bg)',
          }}
        >
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="flex min-h-[50px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium"
            style={{ color: view === 'dashboard' ? 'var(--fg)' : 'var(--fg-muted)' }}
          >
            <LayoutGrid className="h-4 w-4" />
            Skill Tree
          </button>

          <button
            type="button"
            onClick={() =>
              handleOpenLesson(
                activeLesson?.id ?? lastVisited?.lessonId ?? allLessons[0]?.id ?? 'gradient-descent',
                'intuition',
              )
            }
            className="flex min-h-[50px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium"
            style={{ color: view === 'lesson' ? 'var(--fg)' : 'var(--fg-muted)' }}
          >
            <BookOpen className="h-4 w-4" />
            Lesson
          </button>

          <button
            type="button"
            onClick={() => {
              setCommuteStageNumber(currentChapter?.stageNumber ?? 1);
              setView('commute');
            }}
            className="flex min-h-[50px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium"
            style={{ color: view === 'commute' ? 'var(--fg)' : 'var(--fg-muted)' }}
          >
            <Headphones className="h-4 w-4" />
            Commute
          </button>

          <button
            type="button"
            onClick={() => handleOpenSettingsTab('voice')}
            className="flex min-h-[50px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium"
            style={{ color: view === 'settings' ? 'var(--fg)' : 'var(--fg-muted)' }}
          >
            <Settings2 className="h-4 w-4" />
            Settings
          </button>
        </nav>
      </div>
    </div>
  );
}

export default App;
