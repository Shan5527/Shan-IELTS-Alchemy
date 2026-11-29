import { AlertCircle, Eye, Loader2, Pause, Play, RotateCcw } from 'lucide-react';
import { VIDEO_SPECS } from '../types/scene';
import { formatDuration } from '../engine/timeline';
import type { StudioPreviewController } from '../videoRenderer/useStudioPreview';

interface StudioPreviewPanelProps {
  preview: StudioPreviewController;
  disabled?: boolean;
}

export function StudioPreviewPanel({
  preview,
  disabled = false,
}: StudioPreviewPanelProps) {
  const {
    canvasRef,
    timeline,
    isPlaying,
    isPreparingAudio,
    currentTimeSec,
    activeSceneIndex,
    showSafeAreaGuide,
    previewAudioError,
    setShowSafeAreaGuide,
    selectScene,
    togglePlay,
    restart,
  } = preview;

  const activeScene = timeline.scenes[activeSceneIndex] ?? timeline.scenes[0];
  const progressPct =
    timeline.totalDurationSec > 0
      ? Math.min(100, (currentTimeSec / timeline.totalDurationSec) * 100)
      : 0;

  return (
    <section aria-labelledby="studio-preview-heading" className="flex flex-col items-center">
      {/* Top Strip */}
      <div className="mb-2 flex w-full max-w-[276px] items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <h2 id="studio-preview-heading" className="sr-only">
            Vertical 9:16 Reels Preview
          </h2>
          <span
            className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#2E5A44] tabular-nums whitespace-nowrap"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {activeScene?.numberLabel ?? '01'} /{' '}
            {String(timeline.scenes.length).padStart(2, '0')}
          </span>
          <span aria-hidden="true" className="text-[#899889]">
            ·
          </span>
          <span className="truncate font-medium text-[#202923]/80">
            {activeScene?.title ?? 'Scene'}
          </span>
        </div>

        <button
          type="button"
          aria-pressed={showSafeAreaGuide}
          onClick={() => setShowSafeAreaGuide(!showSafeAreaGuide)}
          className={`inline-flex shrink-0 items-center gap-1.5 border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
            showSafeAreaGuide
              ? 'border-[#2E5A44] bg-[#2E5A44] text-[#F5F2EA]'
              : 'border-[#202923]/18 bg-white text-[#202923]/75 hover:border-[#202923]/40'
          }`}
        >
          <Eye className="h-3 w-3" aria-hidden="true" />
          <span>Safe Area</span>
        </button>
      </div>

      {/* Strict 9:16 1080x1920 Canvas Frame */}
      <div className="w-full max-w-[276px] border border-[#202923]/18 bg-[#202923] p-1 shadow-[0_14px_34px_-22px_rgba(32,41,35,0.45)]">
        <div className="relative aspect-[9/16] w-full overflow-hidden bg-[#F5F2EA]">
          <canvas
            ref={canvasRef}
            width={VIDEO_SPECS.WIDTH}
            height={VIDEO_SPECS.HEIGHT}
            data-testid="preview-canvas"
            data-scene-index={activeSceneIndex}
            data-playing={isPlaying ? 'true' : 'false'}
            className="block h-full w-full"
          />
        </div>
      </div>

      {/* Playback Transport */}
      <div className="mt-2.5 w-full max-w-[276px] border border-[#202923]/14 bg-white px-3 py-2.5">
        <div
          className="mb-2.5 h-1 w-full bg-[#EBE6D9]"
          role="progressbar"
          aria-label="Preview playback progress"
          aria-valuenow={Math.round(progressPct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-[#2E5A44] transition-[width] duration-100"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={togglePlay}
              aria-label={
                isPreparingAudio
                  ? 'Cancel loading audio'
                  : isPlaying
                    ? 'Pause video preview'
                    : 'Play complete video preview'
              }
              className="inline-flex items-center gap-1.5 bg-[#202923] px-3 py-1.5 text-xs font-medium text-[#F5F2EA] transition-colors hover:bg-[#2E5A44] disabled:opacity-45 whitespace-nowrap"
            >
              {isPreparingAudio ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Loading…</span>
                </>
              ) : isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Play All</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={disabled || isPreparingAudio}
              onClick={restart}
              aria-label="Restart preview from beginning"
              className="inline-flex items-center justify-center border border-[#202923]/18 bg-[#F5F2EA]/60 p-1.5 text-[#202923] hover:border-[#202923]/40 disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div
            className="text-right font-mono text-[11px] text-[#202923]/75 tabular-nums whitespace-nowrap"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span className="font-medium text-[#202923]">
              {formatDuration(currentTimeSec)}
            </span>
            <span className="mx-1 text-[#899889]">/</span>
            <span>{formatDuration(timeline.totalDurationSec)}</span>
          </div>
        </div>

        {/* Compact Scene Scrubber Pills */}
        <div className="mt-2.5 flex flex-wrap gap-1 border-t border-[#202923]/10 pt-2">
          {timeline.scenes.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => selectScene(idx)}
              className={`border px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                idx === activeSceneIndex
                  ? 'border-[#2E5A44] bg-[#2E5A44] text-[#F5F2EA]'
                  : 'border-[#202923]/15 bg-[#F5F2EA]/60 text-[#202923]/75 hover:border-[#202923]/40'
              }`}
              style={{ fontFamily: 'var(--font-mono)' }}
              title={`${sc.numberLabel}: ${sc.title}`}
            >
              {sc.numberLabel}
            </button>
          ))}
        </div>

        {previewAudioError && (
          <p
            role="alert"
            className="mt-2 flex items-start gap-1.5 border-t border-[#202923]/10 pt-2 text-[11px] text-[#9E2A2B]"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{previewAudioError}</span>
          </p>
        )}
      </div>
    </section>
  );
}
