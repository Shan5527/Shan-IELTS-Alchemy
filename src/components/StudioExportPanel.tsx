import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  Film,
  X,
} from 'lucide-react';
import { formatDuration } from '../engine/timeline';
import type { StudioExportController } from '../videoRenderer/useStudioExport';

interface StudioExportPanelProps {
  exporter: StudioExportController;
  estimatedDurationSec: number;
  onGenerateClick: () => void;
  onDownloadProjectJson: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function StudioExportPanel({
  exporter,
  estimatedDurationSec,
  onGenerateClick,
  onDownloadProjectJson,
}: StudioExportPanelProps) {
  const {
    isGenerating,
    progress,
    result,
    supportedFormats,
    selectedFormatId,
    setSelectedFormatId,
    cancel,
    downloadResult,
  } = exporter;

  return (
    <section
      aria-labelledby="studio-export-heading"
      className="border border-[#202923]/16 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#202923]/10 pb-3">
        <div>
          <p
            className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#2E5A44]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            05 · Export Reel
          </p>
          <h2
            id="studio-export-heading"
            className="text-base font-semibold text-[#202923]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Local 9:16 Video Render
          </h2>
        </div>
        <span
          className="font-mono text-[10px] text-[#202923]/65 tabular-nums"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          1080×1920 · 30 FPS
        </span>
      </div>

      {supportedFormats.length > 0 && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <label
            htmlFor="studio-export-format"
            className="text-xs font-medium text-[#202923]/75"
          >
            Format
          </label>
          <select
            id="studio-export-format"
            value={selectedFormatId}
            disabled={isGenerating}
            onChange={(e) => setSelectedFormatId(e.target.value as 'mp4' | 'webm')}
            className="border border-[#202923]/18 bg-[#F5F2EA]/50 px-2.5 py-1.5 text-xs text-[#202923] focus:border-[#2E5A44] focus:outline-none"
          >
            {supportedFormats.map((fmt) => (
              <option key={fmt.id} value={fmt.id}>
                {fmt.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {isGenerating && (
        <div className="mt-3 space-y-2 border border-[#2E5A44]/25 bg-[#F5F2EA]/75 p-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium text-[#202923]">
              {progress.stageLabel}
            </span>
            <span className="font-mono font-semibold text-[#2E5A44] tabular-nums">
              {progress.percent}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#DDD7C7]">
            <div
              className="h-full bg-[#2E5A44] transition-[width] duration-150"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#202923]/65">
            <span>Elapsed {formatDuration(progress.elapsedSec)}</span>
            <button
              type="button"
              onClick={cancel}
              className="inline-flex items-center gap-1 font-medium text-[#9E2A2B] hover:underline"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Cancel
            </button>
          </div>
        </div>
      )}

      {progress.stage === 'error' && progress.errorMessage && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 border border-[#9E2A2B]/35 bg-[#9E2A2B]/8 p-3 text-xs text-[#7A1E1F]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{progress.errorMessage}</span>
        </div>
      )}

      {result && !isGenerating && (
        <div className="mt-3 space-y-2.5 border border-[#2E5A44]/35 bg-[#2E5A44]/6 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2E5A44]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{result.filename}</span>
          </div>
          <p className="font-mono text-[10px] text-[#202923]/70 tabular-nums">
            {result.width}×{result.height} · {result.fps} FPS ·{' '}
            {formatDuration(result.durationSec)} · {formatBytes(result.sizeBytes)}
          </p>
          <button
            type="button"
            onClick={downloadResult}
            className="flex w-full items-center justify-center gap-2 bg-[#2E5A44] px-4 py-2 text-xs font-semibold text-[#F5F2EA] transition-colors hover:bg-[#202923]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Video</span>
          </button>
        </div>
      )}

      <div className="mt-3 space-y-2">
        <button
          type="button"
          disabled={isGenerating}
          onClick={onGenerateClick}
          className="flex w-full items-center justify-center gap-2 bg-[#2E5A44] px-4 py-2.5 text-xs font-semibold tracking-wide text-[#F5F2EA] transition-colors hover:bg-[#202923] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Film className="h-4 w-4" aria-hidden="true" />
          <span>{isGenerating ? 'Rendering Video…' : 'Generate 9:16 Video'}</span>
        </button>

        <button
          type="button"
          onClick={onDownloadProjectJson}
          className="flex w-full items-center justify-center gap-1.5 border border-[#202923]/18 bg-[#F5F2EA]/60 px-3 py-1.5 text-[11px] font-medium text-[#202923]/80 transition-colors hover:border-[#202923]/45 hover:text-[#202923]"
        >
          <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export Local Project Copy (.json)</span>
        </button>

        <p className="text-[11px] leading-relaxed text-[#202923]/60">
          Renders in real time (~{formatDuration(estimatedDurationSec)}) directly inside your browser using Canvas + Web Audio.
        </p>
      </div>
    </section>
  );
}
