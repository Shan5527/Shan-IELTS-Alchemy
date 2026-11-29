import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AudioSettings,
  CustomAudioAssets,
  LexiContentState,
} from '../types/content';
import type { ExportProgress, GeneratedVideoResult } from '../types/scene';
import { runVideoExport } from '../engine/exportManager';
import {
  detectSupportedExportFormats,
  type SupportedFormatOption,
} from '../engine/videoRecorder';

const INITIAL_PROGRESS: ExportProgress = {
  stage: 'idle',
  stageLabel: 'Ready to generate 1080×1920 Reel',
  percent: 0,
  elapsedSec: 0,
  estimatedRemainingSec: null,
  currentSceneNumber: 1,
};

export interface VideoGenerationController {
  isGenerating: boolean;
  progress: ExportProgress;
  result: GeneratedVideoResult | null;
  supportedFormats: SupportedFormatOption[];
  selectedFormatId: 'webm' | 'mp4';
  setSelectedFormatId: (id: 'webm' | 'mp4') => void;
  generate: (
    content: LexiContentState,
    audioSettings: AudioSettings,
    customAudio: CustomAudioAssets
  ) => Promise<void>;
  cancel: () => void;
  clearResult: () => void;
  downloadResult: () => void;
}

export function useVideoGeneration(): VideoGenerationController {
  const supportedFormats = useMemo(() => detectSupportedExportFormats(), []);
  const [selectedFormatId, setSelectedFormatId] = useState<'webm' | 'mp4'>(
    () => supportedFormats[0]?.id ?? 'webm'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<ExportProgress>(INITIAL_PROGRESS);
  const [result, setResult] = useState<GeneratedVideoResult | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const resultUrlRef = useRef<string | null>(null);

  const revokeCurrentResult = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
  }, []);

  // Release temporary object URL and abort active export on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      revokeCurrentResult();
    };
  }, [revokeCurrentResult]);

  const clearResult = useCallback(() => {
    revokeCurrentResult();
    setResult(null);
    setProgress(INITIAL_PROGRESS);
  }, [revokeCurrentResult]);

  const cancel = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const generate = useCallback(
    async (
      content: LexiContentState,
      audioSettings: AudioSettings,
      customAudio: CustomAudioAssets
    ) => {
      if (isGenerating) return;

      revokeCurrentResult();
      setResult(null);
      setIsGenerating(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const video = await runVideoExport({
          content,
          audioSettings,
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
            stageLabel: 'Generation cancelled.',
            percent: 0,
            elapsedSec: 0,
            estimatedRemainingSec: null,
            currentSceneNumber: 1,
          });
        } else {
          const message =
            err instanceof Error
              ? err.message
              : 'An unexpected error occurred while generating the video.';
          setProgress({
            stage: 'error',
            stageLabel: 'Generation failed',
            percent: 0,
            elapsedSec: 0,
            estimatedRemainingSec: null,
            currentSceneNumber: 1,
            errorMessage: message,
          });
        }
      } finally {
        abortRef.current = null;
        setIsGenerating(false);
      }
    },
    [isGenerating, revokeCurrentResult, selectedFormatId]
  );

  const downloadResult = useCallback(() => {
    if (!result) return;
    const anchor = document.createElement('a');
    anchor.href = result.url;
    anchor.download = result.filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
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
