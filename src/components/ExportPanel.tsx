import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  RefreshCw,
  X,
} from 'lucide-react';
import type { VideoGenerationController } from '../hooks/useVideoGeneration';
import { formatDuration } from '../engine/timeline';

interface ExportPanelProps {
  generation: VideoGenerationController;
  estimatedDurationSec: number;
  onGenerateClick: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function ExportPanel({
  generation,
  estimatedDurationSec,
  onGenerateClick,
}: ExportPanelProps) {
  const {
    isGenerating,
    progress,
    result,
    supportedFormats,
    selectedFormatId,
    setSelectedFormatId,
    cancel,
    clearResult,
    downloadResult,
  } = generation;

  const isUnsupported = supportedFormats.length === 0;

  return (
    <section
      aria-labelledby="export-panel-heading"
      className="border border-[#202923]/18 bg-white p-5 space-y-4"
    >
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <p
            className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#2E5A44]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            03. Export Reel
          </p>
          <h2
            id="export-panel-heading"
            className="mt-0.5 text-lg font-semibold text-[#202923]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Local Browser Render
          </h2>
        </div>

        <span
          className="font-mono text-[11px] text-[#899889] tabular-nums whitespace-nowrap"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          1080×1920 · 30 FPS
        </span>
      </div>

      {/* Format selection only if browser supports multiple codecs */}
      {supportedFormats.length > 1 && !isGenerating && !result && (
        <div className="flex items-center justify-between gap-3 border-t border-[#202923]/10 pt-3">
          <label
            htmlFor="export-format-select"
            className="text-xs font-medium text-[#202923]/80"
          >
            Format
          </label>
          <select
            id="export-format-select"
            value={selectedFormatId}
            onChange={(e) =>
              setSelectedFormatId(e.target.value as 'webm' | 'mp4')
            }
            className="border border-[#202923]/18 bg-[#F5F2EA]/50 px-3 py-1.5 text-xs text-[#202923] focus:border-[#2E5A44] focus:outline-none"
          >
            {supportedFormats.map((fmt) => (
              <option key={fmt.id} value={fmt.id}>
                {fmt.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Browser incompatibility notice */}
      {isUnsupported && (
        <div
          role="alert"
          className="flex items-start gap-2 border border-[#9E2A2B]/35 bg-[#9E2A2B]/8 p-3 text-xs text-[#7A1E1F]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            This browser does not expose MediaRecorder WebM support. Open LexiMotion in Chrome, Edge, or Firefox to export videos locally.
          </span>
        </div>
      )}

      {/* Primary Generate Action (idle / error / cancelled) */}
      {!isGenerating && !result && (
        <div className="space-y-3">
          <button
            type="button"
            disabled={isUnsupported}
            onClick={onGenerateClick}
            className="flex w-full items-center justify-center gap-2.5 bg-[#2E5A44] px-5 py-3.5 text-sm font-medium tracking-wide text-[#F5F2EA] transition-colors duration-150 hover:bg-[#224433] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Film className="h-4 w-4" aria-hidden="true" />
            <span>Generate Video</span>
          </button>

          <p className="text-[11px] leading-relaxed text-[#202923]/65">
            Renders in real time (~{formatDuration(estimatedDurationSec)}) directly inside your browser using Canvas and Web Audio. Keep this tab open during recording.
          </p>
        </div>
      )}

      {/* Active Generation Progress */}
      {isGenerating && (
        <div
          aria-live="polite"
          data-testid="export-progress"
          className="space-y-3 border border-[#2E5A44]/25 bg-[#F5F2EA]/70 p-4"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#202923]">
              {progress.stageLabel}
            </span>
            <span
              className="font-mono font-medium text-[#2E5A44] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {progress.percent}%
            </span>
          </div>

          <div
            className="h-2 w-full bg-[#DDD7C9]"
            role="progressbar"
            aria-label="Video generation progress"
            aria-valuenow={progress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-[#2E5A44] transition-[width] duration-150"
              style={{ width: `${progress.percent}%` }}
            />
          </div>

          <div
            className="flex items-center justify-between font-mono text-[11px] text-[#202923]/70 tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            <span>Elapsed: {formatDuration(progress.elapsedSec)}</span>
            <span>
              {progress.estimatedRemainingSec !== null
                ? `Est. left: ${formatDuration(progress.estimatedRemainingSec)}`
                : 'Calculating…'}
            </span>
          </div>

          <button
            type="button"
            onClick={cancel}
            className="inline-flex w-full items-center justify-center gap-1.5 border border-[#202923]/25 bg-white px-4 py-2 text-xs font-medium text-[#202923] transition-colors hover:border-[#9E2A2B] hover:text-[#9E2A2B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9E2A2B]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cancel Generation</span>
          </button>
        </div>
      )}

      {/* Error or Cancelled State */}
      {!isGenerating && progress.stage === 'error' && progress.errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 border border-[#9E2A2B]/35 bg-[#9E2A2B]/8 p-3.5 text-xs text-[#7A1E1F]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{progress.errorMessage}</span>
        </div>
      )}

      {!isGenerating && progress.stage === 'cancelled' && (
        <p className="text-xs text-[#202923]/70">
          Video generation was cancelled. You can adjust settings and generate again anytime.
        </p>
      )}

      {/* Export Complete Preview & Download */}
      {!isGenerating && result && (
        <div
          data-testid="export-complete"
          className="space-y-4 border-t border-[#202923]/12 pt-4"
        >
          <div className="flex items-start gap-2 text-xs text-[#2E5A44]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold text-[#202923]">
                Reel generated successfully
              </p>
              <p
                className="mt-0.5 truncate font-mono text-[11px] text-[#202923]/70 tabular-nums"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {result.filename} · {formatFileSize(result.sizeBytes)} ·{' '}
                {formatDuration(result.durationSec)}
              </p>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[240px] border border-[#202923]/18 bg-[#202923] p-1">
            <video
              controls
              playsInline
              src={result.url}
              data-testid="exported-video-player"
              className="aspect-[9/16] w-full bg-black"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={downloadResult}
              className="inline-flex items-center justify-center gap-2 bg-[#2E5A44] px-4 py-3 text-xs font-medium tracking-wide text-[#F5F2EA] transition-colors hover:bg-[#224433] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download Video</span>
            </button>

            <button
              type="button"
              onClick={clearResult}
              className="inline-flex items-center justify-center gap-2 border border-[#202923]/22 bg-[#F5F2EA]/60 px-4 py-3 text-xs font-medium tracking-wide text-[#202923] transition-colors hover:border-[#202923]/45 hover:bg-[#EBE6D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Generate Another</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
