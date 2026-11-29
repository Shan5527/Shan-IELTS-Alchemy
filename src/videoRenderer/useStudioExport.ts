import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CustomAudioAssets } from '../types/content';
import type { ExportProgress, GeneratedVideoResult } from '../types/scene';
import {
  detectSupportedExportFormats,
  type SupportedFormatOption,
} from '../engine/videoRecorder';
import type { StudioProject } from '../weekdaySeries/types';
import { runStudioVideoExport } from './weekdayExportManager';

const INITIAL_PROGRESS: ExportProgress = {
  stage: 'idle',
  stageLabel: 'Ready to export 1080×1920 Reel',
  percent: 0,
  elapsedSec: 0,
  estimatedRemainingSec: null,
  currentSceneNumber: 1,
};

export interface StudioExportController {
  isGenerating: boolean;
  progress: ExportProgress;
  result: GeneratedVideoResult | null;
  supportedFormats: SupportedFormatOption[];
  selectedFormatId: 'mp4' | 'webm';
  setSelectedFormatId: (id: 'mp4' | 'webm') => void;
  generate: (project: StudioProject, customAudio: CustomAudioAssets) => Promise<void>;
  cancel: () => void;
  clearResult: () => void;
  downloadResult: () => void;
}

export function useStudioExport(): StudioExportController {
  const supportedFormats = useMemo(() => {
    const detected = detectSupportedExportFormats();
    // Place MP4 first when browser natively supports it
    return [...detected].sort((a, b) => (a.id === 'mp4' ? -1 : b.id === 'mp4' ? 1 : 0));
  }, []);

  const [selectedFormatId, setSelectedFormatId] = useState<'mp4' | 'webm'>(
    () => supportedFormats[0]?.id ?? 'webm'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<ExportProgress>(INITIAL_PROGRESS);
  const [result, setResult] = useState<GeneratedVideoResult | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const resultUrlRef = useRef<string | null>(null);

  const revokeUrl = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      revokeUrl();
    };
  }, [revokeUrl]);

  const clearResult = useCallback(() => {
    revokeUrl();
    setResult(null);
    setProgress(INITIAL_PROGRESS);
  }, [revokeUrl]);

  const cancel = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const generate = useCallback(
    async (project: StudioProject, customAudio: CustomAudioAssets) => {
      if (isGenerating) return;
      revokeUrl();
      setResult(null);
      setIsGenerating(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const video = await runStudioVideoExport({
          project,
          customAudio,
          formatId: selectedFormatId,
          signal: controller.signal,
          onProgress: (next) => setProgress(next),
        });
        resultUrlRef.current = video.url;
        setResult(video);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setProgress({
            stage: 'cancelled',
            stageLabel: 'Export cancelled.',
            percent: 0,
            elapsedSec: 0,
            estimatedRemainingSec: null,
            currentSceneNumber: 1,
          });
        } else {
          setProgress({
            stage: 'error',
            stageLabel: 'Export failed',
            percent: 0,
            elapsedSec: 0,
            estimatedRemainingSec: null,
            currentSceneNumber: 1,
            errorMessage:
              err instanceof Error ? err.message : 'Unexpected video rendering error.',
          });
        }
      } finally {
        abortRef.current = null;
        setIsGenerating(false);
      }
    },
    [isGenerating, revokeUrl, selectedFormatId]
  );

  const downloadResult = useCallback(() => {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result.url;
    a.download = result.filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [result]);

  return {
    isGenerating,
    progress,
    result,
    supportedFormats,
    selectedFormatId,
    setSelectedFormatId,
    generate,
    cancel,
    clearResult,
    downloadResult,
  };
}
