import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, Lock, Users, X } from 'lucide-react';
import {
  EMPTY_CUSTOM_AUDIO,
  type AudioSettings,
  type CustomAudioAssets,
} from './types/content';
import {
  buildScenesForSeries,
  createInitialStudioProject,
} from './weekdaySeries/seriesRegistry';
import type {
  CreativeDirection,
  ProjectMeta,
  SeriesContentMap,
  StudioProject,
  StudioScene,
  WeekdayId,
} from './weekdaySeries/types';
import { generateHookAlternatives } from './hookEngine/hookGenerator';
import { clearStudioNarrationCache } from './videoRenderer/weekdayAudioMixer';
import { useStudioPreview } from './videoRenderer/useStudioPreview';
import { useStudioExport } from './videoRenderer/useStudioExport';
import { useCollaboration } from './collaboration/useCollaboration';
import { Header } from './components/Header';
import { WeekdayHome } from './components/WeekdayHome';
import { SeriesWorkspace } from './components/SeriesWorkspace';
import { HookEnginePanel } from './components/HookEnginePanel';
import { SceneEditorPanel } from './sceneEditor/SceneEditorPanel';
import { StudioAudioPanel } from './components/StudioAudioPanel';
import { StudioPreviewPanel } from './components/StudioPreviewPanel';
import { StudioExportPanel } from './components/StudioExportPanel';
import { CollaborationDrawer } from './components/CollaborationDrawer';

function buildProjectWithHooks(seriesId: WeekdayId): StudioProject {
  const base = createInitialStudioProject(seriesId);
  const options = generateHookAlternatives(
    seriesId,
    base.seriesData,
    base.hooks.selectedStyle,
    0
  );
  const firstText = options[0]?.text ?? base.hooks.selectedHookText;
  const scenes = buildScenesForSeries(
    seriesId,
    base.seriesData,
    firstText,
    base.creative
  );
  return {
    ...base,
    hooks: {
      ...base.hooks,
      selectedHookId: options[0]?.id ?? base.hooks.selectedHookId,
      selectedHookText: firstText,
      options,
    },
    scenes,
  };
}

export default function App() {
  const [view, setView] = useState<'home' | 'workspace'>('home');
  const [project, setProject] = useState<StudioProject>(() =>
    buildProjectWithHooks('monday')
  );
  const [customAudio, setCustomAudio] = useState<CustomAudioAssets>(() => ({
    ...EMPTY_CUSTOM_AUDIO,
  }));
  const [collabDrawerOpen, setCollabDrawerOpen] = useState(false);
  const [collabInitialTab, setCollabInitialTab] = useState<'host' | 'join'>('host');

  const handleApplySyncedProject = useCallback((nextProject: StudioProject) => {
    setProject(nextProject);
  }, []);

  const collab = useCollaboration(project, handleApplySyncedProject);
  const exporter = useStudioExport();
  const preview = useStudioPreview(project, customAudio, exporter.isGenerating);

  // If opened via ?invite= URL, automatically open the Join lobby
  useEffect(() => {
    if (collab.parsedIncomingOffer && collab.mode === 'solo') {
      setCollabInitialTab('join');
      setCollabDrawerOpen(true);
    }
  }, [collab.parsedIncomingOffer, collab.mode]);

  // When a guest successfully synchronizes into a room, jump straight into the active workspace
  useEffect(() => {
    if (collab.mode === 'guest' && collab.connectionHealth === 'connected') {
      setView('workspace');
    }
  }, [collab.mode, collab.connectionHealth]);

  const handleSelectSeriesFromHome = useCallback(
    (seriesId: WeekdayId) => {
      if (project.seriesId !== seriesId) {
        const fresh = buildProjectWithHooks(seriesId);
        collab.dispatchOperation('series', 'seriesId', {
          type: 'series:switch',
          seriesId,
          resetProject: fresh,
        });
      }
      exporter.clearResult();
      setView('workspace');
    },
    [collab, exporter, project.seriesId]
  );

  const handleSwitchSeriesInWorkspace = useCallback(
    (seriesId: WeekdayId) => {
      const fresh = buildProjectWithHooks(seriesId);
      collab.dispatchOperation('series', 'seriesId', {
        type: 'series:switch',
        seriesId,
        resetProject: fresh,
      });
      exporter.clearResult();
    },
    [collab, exporter]
  );

  const handleUpdateMeta = useCallback(
    (patch: Partial<ProjectMeta>, fieldKey: string) => {
      collab.dispatchOperation('meta', fieldKey, {
        type: 'meta:update',
        patch,
      });
    },
    [collab]
  );

  const handleUpdateSeriesData = useCallback(
    <K extends WeekdayId>(
      seriesId: K,
      patch: Partial<SeriesContentMap[K]>,
      fieldKey: string
    ) => {
      const nextSeriesData: SeriesContentMap = {
        ...project.seriesData,
        [seriesId]: {
          ...project.seriesData[seriesId],
          ...patch,
        },
      };
      const regeneratedScenes = buildScenesForSeries(
        seriesId,
        nextSeriesData,
        project.hooks.selectedHookText,
        project.creative
      );
      collab.dispatchOperation('series', fieldKey, {
        type: 'seriesData:update',
        seriesId,
        patch,
        regeneratedScenes,
      });
    },
    [collab, project.creative, project.hooks.selectedHookText, project.seriesData]
  );

  const handleUpdateCreative = useCallback(
    (patch: Partial<CreativeDirection>, fieldKey: string) => {
      collab.dispatchOperation('creative', fieldKey, {
        type: 'creative:update',
        patch,
      });
    },
    [collab]
  );

  const handleRebuildScenes = useCallback(() => {
    const rebuilt = buildScenesForSeries(
      project.seriesId,
      project.seriesData,
      project.hooks.selectedHookText,
      project.creative
    );
    collab.dispatchOperation('scenes', 'scenes.rebuild', {
      type: 'scenes:replace',
      scenes: rebuilt,
    });
  }, [collab, project.creative, project.hooks.selectedHookText, project.seriesData, project.seriesId]);

  const handleUpdateHooks = useCallback(
    (
      nextHooks: StudioProject['hooks'],
      openingScenePatch?: { headline: string; narrationText: string; subtitleText: string }
    ) => {
      collab.dispatchOperation('hooks', 'hooks.selected', {
        type: 'hooks:update',
        hooks: nextHooks,
        openingScenePatch,
      });
    },
    [collab]
  );

  const handleUpdateScene = useCallback(
    (
      sceneId: string,
      patch: Partial<StudioScene>,
      fieldKey: string,
      isScriptOnly: boolean
    ) => {
      collab.dispatchOperation(isScriptOnly ? 'script' : 'scenes', fieldKey, {
        type: 'scene:update',
        sceneId,
        patch,
      });
    },
    [collab]
  );

  const handleAddScene = useCallback(
    (scene: StudioScene) => {
      collab.dispatchOperation('scenes', `scene:add:${scene.id}`, {
        type: 'scene:add',
        scene,
      });
    },
    [collab]
  );

  const handleDeleteScene = useCallback(
    (sceneId: string) => {
      collab.dispatchOperation('scenes', `scene:delete:${sceneId}`, {
        type: 'scene:delete',
        sceneId,
      });
    },
    [collab]
  );

  const handleReorderScene = useCallback(
    (fromIndex: number, toIndex: number) => {
      collab.dispatchOperation('scenes', 'scenes.order', {
        type: 'scene:reorder',
        fromIndex,
        toIndex,
      });
    },
    [collab]
  );

  const handleChangeAudioSettings = useCallback(
    (patch: Partial<AudioSettings>, fieldKey: string) => {
      collab.dispatchOperation('audio', fieldKey, {
        type: 'audio:update',
        patch,
      });
    },
    [collab]
  );

  const handleChangeCustomAudio = useCallback(
    (patch: Partial<CustomAudioAssets>) => {
      setCustomAudio((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleReset = useCallback(() => {
    if (exporter.isGenerating) exporter.cancel();
    exporter.clearResult();
    preview.pause();
    if (customAudio.recordedNarrationUrl) {
      URL.revokeObjectURL(customAudio.recordedNarrationUrl);
    }
    clearStudioNarrationCache();
    const fresh = buildProjectWithHooks(project.seriesId);
    collab.dispatchOperation('series', 'project.reset', {
      type: 'series:switch',
      seriesId: project.seriesId,
      resetProject: fresh,
    });
    setCustomAudio({ ...EMPTY_CUSTOM_AUDIO });
    preview.selectScene(0);
  }, [collab, customAudio.recordedNarrationUrl, exporter, preview, project.seriesId]);

  const handleGenerateClick = useCallback(() => {
    preview.pause();
    void exporter.generate(project, customAudio);
  }, [customAudio, exporter, preview, project]);

  const openCollaborate = useCallback((tab: 'host' | 'join' = 'host') => {
    setCollabInitialTab(tab);
    setCollabDrawerOpen(true);
  }, []);

  const onlineParticipants = collab.participants.filter(
    (p) => p.status === 'online' || p.status === 'connecting'
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F2EA] text-[#202923]">
      <Header
        view={view}
        onGoHome={() => setView('home')}
        onReset={handleReset}
        onOpenCollaborate={() => openCollaborate('host')}
        collabMode={collab.mode}
        collabRole={collab.localRole}
        collabParticipantCount={onlineParticipants.length}
        collabHealth={collab.connectionHealth}
        disabled={exporter.isGenerating}
      />

      {/* Session Ended / Host Disconnect Recovery Banner */}
      {collab.sessionEndedBanner && (
        <div
          role="status"
          className="border-b border-[#A96B1A]/40 bg-[#D9AC62]/18 px-5 py-3 sm:px-8"
        >
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 text-xs text-[#202923]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#A96B1A]" />
              <span>{collab.sessionEndedBanner}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => collab.downloadLocalProjectCopy(project)}
                className="inline-flex items-center gap-1.5 bg-[#202923] px-3 py-1.5 text-[11px] font-medium text-[#F5F2EA] hover:bg-[#2E5A44]"
              >
                <Download className="h-3 w-3" />
                <span>Download Local Copy</span>
              </button>
              <button
                type="button"
                onClick={collab.dismissSessionEndedBanner}
                aria-label="Dismiss session notice"
                className="p-1 text-[#202923]/70 hover:text-[#202923]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Live Collaboration Presence Strip */}
      {collab.mode !== 'solo' && (
        <div className="border-b border-[#2E5A44]/25 bg-white px-5 py-2.5 sm:px-8">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#2E5A44]">
                <span
                  className={`h-2 w-2 ${
                    collab.connectionHealth === 'connected'
                      ? 'bg-[#2E5A44]'
                      : collab.connectionHealth === 'reconnecting'
                        ? 'bg-[#D9AC62]'
                        : 'bg-[#9E2A2B]'
                  }`}
                />
                {collab.roomName} ({collab.roomId})
              </span>

              <span className="text-[#202923]/30">|</span>

              <div className="flex flex-wrap items-center gap-1.5">
                {collab.participants.map((p) => (
                  <span
                    key={p.peerId}
                    className="inline-flex items-center gap-1 border border-[#202923]/14 bg-[#F5F2EA] px-2 py-0.5 text-[11px]"
                    title={`${p.displayName} (${p.role}) — ${p.activeField || p.status}`}
                  >
                    <span
                      className="h-2 w-2"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="font-medium text-[#202923]">
                      {p.displayName}
                    </span>
                    <span className="font-mono text-[9px] uppercase text-[#202923]/55">
                      {p.role}
                    </span>
                  </span>
                ))}
              </div>

              {collab.editingLocked && (
                <span className="inline-flex items-center gap-1 border border-[#A96B1A]/40 bg-[#D9AC62]/15 px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#8A520F]">
                  <Lock className="h-3 w-3" />
                  Editing Locked by Host
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCollabDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 border border-[#202923]/20 bg-[#F5F2EA] px-3 py-1 text-[11px] font-medium text-[#202923] hover:border-[#2E5A44] hover:text-[#2E5A44]"
            >
              <Users className="h-3 w-3" />
              <span>Room Controls & Comments ({collab.comments.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content: Weekday Home OR Series Creation Workspace */}
      <main className="flex-1">
        {view === 'home' ? (
          <WeekdayHome
            activeSeriesId={project.seriesId}
            onSelectSeries={handleSelectSeriesFromHome}
            onOpenCollaborate={openCollaborate}
          />
        ) : (
          <div className="mx-auto w-full max-w-[1400px] px-5 py-6 sm:px-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              {/* Left Column: Series Workspace, Hook Engine, Scene Editor, Audio */}
              <div className="space-y-7 lg:col-span-7">
                <SeriesWorkspace
                  project={project}
                  canEditMeta={collab.canMutate('meta')}
                  canEditSeriesData={collab.canMutate('series')}
                  canEditCreative={collab.canMutate('creative')}
                  canSwitchSeries={collab.canMutate('series')}
                  disabled={exporter.isGenerating}
                  onSwitchSeries={handleSwitchSeriesInWorkspace}
                  onUpdateMeta={handleUpdateMeta}
                  onUpdateSeriesData={handleUpdateSeriesData}
                  onUpdateCreative={handleUpdateCreative}
                  onRebuildScenes={handleRebuildScenes}
                  onFocusField={collab.updatePresence}
                />

                <HookEnginePanel
                  project={project}
                  canEditHooks={collab.canMutate('hooks')}
                  disabled={exporter.isGenerating}
                  onUpdateHooks={handleUpdateHooks}
                  onPreviewHookScene={() => preview.previewSingleScene(0)}
                  onFocusField={collab.updatePresence}
                />

                <SceneEditorPanel
                  timeline={preview.timeline}
                  activeSceneIndex={preview.activeSceneIndex}
                  canEditScript={collab.canMutate('script')}
                  canEditStructure={collab.canMutate('scenes')}
                  disabled={exporter.isGenerating}
                  onSelectScene={preview.selectScene}
                  onPreviewScene={preview.previewSingleScene}
                  onUpdateScene={handleUpdateScene}
                  onAddScene={handleAddScene}
                  onDeleteScene={handleDeleteScene}
                  onReorderScene={handleReorderScene}
                  onFocusField={collab.updatePresence}
                />

                <StudioAudioPanel
                  scenes={project.scenes}
                  settings={project.audioSettings}
                  customAudio={customAudio}
                  canEditAudio={collab.canMutate('audio')}
                  disabled={exporter.isGenerating}
                  onChangeSettings={handleChangeAudioSettings}
                  onChangeCustomAudio={handleChangeCustomAudio}
                />
              </div>

              {/* Right Column: Sticky Vertical 9:16 Video Preview & Export */}
              <div className="space-y-4 lg:sticky lg:top-4 lg:col-span-5">
                <StudioPreviewPanel
                  preview={preview}
                  disabled={exporter.isGenerating}
                />

                <StudioExportPanel
                  exporter={exporter}
                  estimatedDurationSec={preview.timeline.totalDurationSec}
                  onGenerateClick={handleGenerateClick}
                  onDownloadProjectJson={() => collab.downloadLocalProjectCopy(project)}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Preserved User-Edited Footer */}
      <footer className="border-t border-[#202923]/10 bg-[#F5F2EA] py-5">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-5 text-xs text-[#202923]/60 sm:px-8">
          <span
            className="font-mono text-[11px] tracking-[0.12em] uppercase"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            IELTS_Alchemy · This_Website_Made_by_Content_team!!!!
          </span>
          <span>
            By Shanmugapriyan M and Rajalakshmi S
          </span>
        </div>
      </footer>

      {/* Serverless WebRTC Collaboration Lobby & Live Room Drawer */}
      <CollaborationDrawer
        open={collabDrawerOpen}
        initialTab={collabInitialTab}
        collab={collab}
        project={project}
        onClose={() => setCollabDrawerOpen(false)}
      />
    </div>
  );
}
