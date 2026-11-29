import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Mic,
  Music,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  AiVoiceName,
  AudioSettings,
  CustomAudioAssets,
  LexiContentState,
  NarrationSource,
  VoiceTonePreset,
} from '../types/content';
import {
  AI_VOICE_OPTIONS,
  fetchAiSceneNarrations,
  formatCopyableNarrationScript,
  getCachedAiNarration,
  VOICE_TONE_PRESETS,
} from '../audio/ttsEngine';
import { decodeBlobToAudioBuffer, VoiceRecorder } from '../audio/voiceRecorder';
import { buildNarrationScripts, formatDuration } from '../engine/timeline';

interface AudioControlsProps {
  content: LexiContentState;
  settings: AudioSettings;
  customAudio: CustomAudioAssets;
  disabled?: boolean;
  onChangeSettings: (patch: Partial<AudioSettings>) => void;
  onChangeCustomAudio: (patch: Partial<CustomAudioAssets>) => void;
}

export function AudioControls({
  content,
  settings,
  customAudio,
  disabled = false,
  onChangeSettings,
  onChangeCustomAudio,
}: AudioControlsProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [samplePreviewUrl, setSamplePreviewUrl] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const recorderRef = useRef<VoiceRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  const scripts = useMemo(() => buildNarrationScripts(content), [content]);
  const copyableScript = useMemo(
    () => formatCopyableNarrationScript(scripts),
    [scripts]
  );

  // Sync preview sample URL with cache whenever content, voice, or tone changes
  useEffect(() => {
    const cached = getCachedAiNarration(
      scripts,
      settings.aiVoiceName,
      settings.voiceTonePreset
    );
    setSamplePreviewUrl(cached ? cached.previewUrlByScene.hook : null);
  }, [scripts, settings.aiVoiceName, settings.voiceTonePreset]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      recorderRef.current?.cancel();
    };
  }, []);

  const handleGenerateAiVoice = async () => {
    setAudioError(null);
    setIsGeneratingVoice(true);
    try {
      const cached = await fetchAiSceneNarrations(
        scripts,
        settings.aiVoiceName,
        settings.voiceTonePreset
      );
      setSamplePreviewUrl(cached.previewUrlByScene.hook);
    } catch (err) {
      setAudioError(
        err instanceof Error
          ? err.message
          : 'Unable to generate AI studio voice.'
      );
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(copyableScript);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      setAudioError('Could not access clipboard. You can select and copy the script text manually.');
    }
  };

  const handleToggleRecording = async () => {
    setAudioError(null);
    if (isRecording) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      try {
        const res = await recorderRef.current?.stop();
        setIsRecording(false);
        setRecordingSeconds(0);
        if (res) {
          if (customAudio.recordedNarrationUrl) {
            URL.revokeObjectURL(customAudio.recordedNarrationUrl);
          }
          onChangeCustomAudio({
            recordedNarrationBlob: res.blob,
            recordedNarrationUrl: res.url,
            recordedNarrationDuration: res.durationSec,
          });
        }
      } catch (err) {
        setIsRecording(false);
        setAudioError(
          err instanceof Error
            ? err.message
            : 'Failed to save microphone recording.'
        );
      }
      return;
    }

    try {
      const rec = new VoiceRecorder();
      recorderRef.current = rec;
      await rec.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      const started = performance.now();
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((performance.now() - started) / 1000);
      }, 150);
    } catch (err) {
      setIsRecording(false);
      setAudioError(
        err instanceof Error ? err.message : 'Could not access microphone.'
      );
    }
  };

  const handleClearRecording = () => {
    if (customAudio.recordedNarrationUrl) {
      URL.revokeObjectURL(customAudio.recordedNarrationUrl);
    }
    onChangeCustomAudio({
      recordedNarrationBlob: null,
      recordedNarrationUrl: null,
      recordedNarrationDuration: 0,
    });
  };

  const handleUploadNarration = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setAudioError(null);
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const ctx = new AudioContext();
      const buf = await decodeBlobToAudioBuffer(ctx, file);
      await ctx.close();
      onChangeCustomAudio({
        uploadedNarrationFile: file,
        uploadedNarrationName: file.name,
        uploadedNarrationDuration: Number(buf.duration.toFixed(2)),
      });
    } catch {
      setAudioError(
        'Could not decode that narration audio file. Please try MP3, WAV, OGG, or M4A.'
      );
    } finally {
      event.target.value = '';
    }
  };

  const handleUploadMusic = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    setAudioError(null);
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const ctx = new AudioContext();
      const buf = await decodeBlobToAudioBuffer(ctx, file);
      await ctx.close();
      onChangeCustomAudio({
        uploadedMusicFile: file,
        uploadedMusicName: file.name,
        uploadedMusicDuration: Number(buf.duration.toFixed(2)),
      });
      onChangeSettings({ musicEnabled: true });
    } catch {
      setAudioError(
        'Could not decode that music track. Please try MP3, WAV, OGG, or M4A.'
      );
    } finally {
      event.target.value = '';
    }
  };

  const handleRemoveMusic = () => {
    onChangeCustomAudio({
      uploadedMusicFile: null,
      uploadedMusicName: null,
      uploadedMusicDuration: 0,
    });
    onChangeSettings({ musicEnabled: false });
  };

  return (
    <section aria-labelledby="audio-studio-heading" className="space-y-6">
      <div className="border-b border-[#202923]/12 pb-4">
        <p
          className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#2E5A44]"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          02. Sound Design
        </p>
        <h2
          id="audio-studio-heading"
          className="mt-1 text-2xl font-semibold tracking-tight text-[#202923]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Narration & Background Music
        </h2>
      </div>

      {audioError && (
        <div
          role="alert"
          className="border border-[#9E2A2B]/40 bg-[#9E2A2B]/8 px-4 py-3 text-xs text-[#7A1E1F]"
        >
          {audioError}
        </div>
      )}

      {/* Voice Narration Block */}
      <div className="space-y-4 border border-[#202923]/14 bg-white p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Volume2 className="h-4 w-4 text-[#2E5A44]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#202923]">
              Voice Narration
            </h3>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.narrationEnabled}
            aria-label="Enable voice narration"
            disabled={disabled}
            onClick={() =>
              onChangeSettings({ narrationEnabled: !settings.narrationEnabled })
            }
            className={`relative inline-flex h-6 w-11 items-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
              settings.narrationEnabled
                ? 'border-[#2E5A44] bg-[#2E5A44]'
                : 'border-[#202923]/25 bg-[#EBE6D9]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 bg-[#F5F2EA] transition-transform ${
                settings.narrationEnabled ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {settings.narrationEnabled && (
          <div className="space-y-4 pt-1">
            {/* Narration Source Tabs */}
            <div
              role="tablist"
              aria-label="Voice narration source"
              className="grid grid-cols-3 border border-[#202923]/18 bg-[#F5F2EA] p-0.5"
            >
              {(
                [
                  { id: 'ai-voice', label: 'AI Studio Voice' },
                  { id: 'upload', label: 'Upload MP3' },
                  { id: 'record', label: 'Record Mic' },
                ] as Array<{ id: NarrationSource; label: string }>
              ).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  role="tab"
                  aria-selected={settings.narrationSource === src.id}
                  disabled={disabled}
                  onClick={() => onChangeSettings({ narrationSource: src.id })}
                  className={`py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
                    settings.narrationSource === src.id
                      ? 'bg-[#202923] text-[#F5F2EA]'
                      : 'text-[#202923]/75 hover:text-[#202923]'
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>

            {settings.narrationSource === 'ai-voice' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ai-voice-select"
                      className="mb-1.5 block text-xs font-medium text-[#202923]/80"
                    >
                      Neural studio voice
                    </label>
                    <select
                      id="ai-voice-select"
                      value={settings.aiVoiceName}
                      disabled={disabled || isGeneratingVoice}
                      onChange={(e) =>
                        onChangeSettings({
                          aiVoiceName: e.target.value as AiVoiceName,
                        })
                      }
                      className="w-full border border-[#202923]/18 bg-[#F5F2EA]/50 px-3 py-2 text-sm text-[#202923] focus:border-[#2E5A44] focus:outline-none"
                    >
                      {AI_VOICE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="voice-tone-select"
                      className="mb-1.5 block text-xs font-medium text-[#202923]/80"
                    >
                      Tone & delivery style
                    </label>
                    <select
                      id="voice-tone-select"
                      value={settings.voiceTonePreset}
                      disabled={disabled || isGeneratingVoice}
                      onChange={(e) =>
                        onChangeSettings({
                          voiceTonePreset: e.target.value as VoiceTonePreset,
                        })
                      }
                      className="w-full border border-[#202923]/18 bg-[#F5F2EA]/50 px-3 py-2 text-sm text-[#202923] focus:border-[#2E5A44] focus:outline-none"
                    >
                      {VOICE_TONE_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.id}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Generate & Audition AI Voice */}
                <div className="space-y-3 border border-[#202923]/12 bg-[#F5F2EA]/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={disabled || isGeneratingVoice}
                      onClick={handleGenerateAiVoice}
                      className="inline-flex items-center gap-2 bg-[#202923] px-4 py-2 text-xs font-medium text-[#F5F2EA] transition-colors hover:bg-[#2E5A44] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                    >
                      {isGeneratingVoice ? (
                        <>
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                          <span>Generating 5-Scene Voiceover…</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {samplePreviewUrl
                              ? 'Regenerate AI Voiceover'
                              : 'Generate AI Voiceover'}
                          </span>
                        </>
                      )}
                    </button>

                    <span
                      className="font-mono text-[11px] text-[#2E5A44]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {samplePreviewUrl
                        ? '5 scene clips ready'
                        : 'Generates automatically on Play or Export'}
                    </span>
                  </div>

                  {samplePreviewUrl && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] text-[#202923]/70">
                        Scene 01 Hook voice sample (click <strong>Play All</strong> in preview to hear all 5 synced scenes):
                      </p>
                      <audio
                        controls
                        src={samplePreviewUrl}
                        className="h-9 w-full"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <label
                        htmlFor="narration-speed"
                        className="font-medium text-[#202923]/80"
                      >
                        Playback pace
                      </label>
                      <span
                        className="font-mono text-[#2E5A44] tabular-nums"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {settings.narrationSpeed.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      id="narration-speed"
                      type="range"
                      min={0.85}
                      max={1.2}
                      step={0.05}
                      value={settings.narrationSpeed}
                      disabled={disabled}
                      onChange={(e) =>
                        onChangeSettings({
                          narrationSpeed: parseFloat(e.target.value),
                        })
                      }
                      className="editorial-slider w-full"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <label
                        htmlFor="voice-volume"
                        className="font-medium text-[#202923]/80"
                      >
                        Voice volume
                      </label>
                      <span
                        className="font-mono text-[#2E5A44] tabular-nums"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {Math.round(settings.voiceVolume * 100)}%
                      </span>
                    </div>
                    <input
                      id="voice-volume"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.voiceVolume}
                      disabled={disabled}
                      onChange={(e) =>
                        onChangeSettings({
                          voiceVolume: parseFloat(e.target.value),
                        })
                      }
                      className="editorial-slider w-full"
                    />
                  </div>
                </div>
              </div>
            )}

            {settings.narrationSource === 'upload' && (
              <div className="space-y-3.5 border border-[#202923]/12 bg-[#F5F2EA]/60 p-4">
                <p className="text-xs leading-relaxed text-[#202923]/75">
                  Prefer an external voice tool like <strong>Luvvoice</strong>,{' '}
                  <strong>EasyVoice (Kokoro)</strong>, or{' '}
                  <strong>ElevenLabs</strong>? Copy your formatted 5-scene script below, generate an MP3, and upload it here.
                </p>

                <div className="border border-[#202923]/14 bg-white p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span
                      className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#2E5A44]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      Ready-to-paste 5-scene script
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyScript}
                      className="inline-flex items-center gap-1.5 border border-[#202923]/18 bg-[#F5F2EA]/60 px-2.5 py-1 text-[11px] font-medium text-[#202923] transition-colors hover:border-[#2E5A44] hover:text-[#2E5A44]"
                    >
                      {copiedScript ? (
                        <>
                          <Check className="h-3 w-3 text-[#2E5A44]" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          <span>Copy Script</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="whitespace-pre-line text-xs leading-relaxed text-[#202923]/80 max-h-28 overflow-y-auto">
                    {copyableScript}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 border border-[#202923]/25 bg-white px-4 py-2 text-xs font-medium text-[#202923] transition-colors hover:border-[#2E5A44] hover:text-[#2E5A44]">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {customAudio.uploadedNarrationName
                        ? 'Replace Narration MP3'
                        : 'Upload Narration MP3 / WAV'}
                    </span>
                    <input
                      type="file"
                      accept="audio/*"
                      disabled={disabled}
                      onChange={handleUploadNarration}
                      className="sr-only"
                    />
                  </label>

                  {customAudio.uploadedNarrationName && (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onChangeCustomAudio({
                          uploadedNarrationFile: null,
                          uploadedNarrationName: null,
                          uploadedNarrationDuration: 0,
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-xs text-[#202923]/70 hover:text-[#9E2A2B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>

                {customAudio.uploadedNarrationName && (
                  <p className="font-mono text-xs text-[#2E5A44] tabular-nums">
                    {customAudio.uploadedNarrationName} ·{' '}
                    {formatDuration(customAudio.uploadedNarrationDuration)}
                  </p>
                )}

                <div className="pt-1">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label
                      htmlFor="voice-volume-upload"
                      className="font-medium text-[#202923]/80"
                    >
                      Voice volume
                    </label>
                    <span
                      className="font-mono text-[#2E5A44] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {Math.round(settings.voiceVolume * 100)}%
                    </span>
                  </div>
                  <input
                    id="voice-volume-upload"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.voiceVolume}
                    disabled={disabled}
                    onChange={(e) =>
                      onChangeSettings({
                        voiceVolume: parseFloat(e.target.value),
                      })
                    }
                    className="editorial-slider w-full"
                  />
                </div>
              </div>
            )}

            {settings.narrationSource === 'record' && (
              <div className="space-y-3 border border-[#202923]/12 bg-[#F5F2EA]/60 p-4">
                <p className="text-xs leading-relaxed text-[#202923]/75">
                  Record your own voiceover reading the five scenes. Your recording stays in temporary browser memory and mixes directly into the exported Reel.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={handleToggleRecording}
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      isRecording
                        ? 'bg-[#9E2A2B] text-white hover:bg-[#7F2021]'
                        : 'bg-[#202923] text-[#F5F2EA] hover:bg-[#2E5A44]'
                    }`}
                  >
                    {isRecording ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        <span>Stop Recording ({formatDuration(recordingSeconds)})</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {customAudio.recordedNarrationBlob
                            ? 'Record Again'
                            : 'Start Recording'}
                        </span>
                      </>
                    )}
                  </button>

                  {customAudio.recordedNarrationUrl && !isRecording && (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={handleClearRecording}
                      className="inline-flex items-center gap-1.5 border border-[#202923]/20 bg-white px-3 py-2 text-xs text-[#202923]/80 hover:border-[#9E2A2B] hover:text-[#9E2A2B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                {customAudio.recordedNarrationUrl && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs text-[#2E5A44]">
                      <span className="font-medium">Recorded voiceover ready</span>
                      <span
                        className="font-mono tabular-nums"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {formatDuration(customAudio.recordedNarrationDuration)}
                      </span>
                    </div>
                    <audio
                      controls
                      src={customAudio.recordedNarrationUrl}
                      className="h-9 w-full"
                    />
                  </div>
                )}

                <div className="pt-1">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label
                      htmlFor="voice-volume-record"
                      className="font-medium text-[#202923]/80"
                    >
                      Voice volume
                    </label>
                    <span
                      className="font-mono text-[#2E5A44] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {Math.round(settings.voiceVolume * 100)}%
                    </span>
                  </div>
                  <input
                    id="voice-volume-record"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.voiceVolume}
                    disabled={disabled}
                    onChange={(e) =>
                      onChangeSettings({
                        voiceVolume: parseFloat(e.target.value),
                      })
                    }
                    className="editorial-slider w-full"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Background Music Block — Real Audio Upload Only (Zero Synthetic Noise) */}
      <div className="space-y-4 border border-[#202923]/14 bg-white p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Music className="h-4 w-4 text-[#2E5A44]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#202923]">
              Background Music
            </h3>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.musicEnabled}
            aria-label="Enable background music"
            disabled={disabled}
            onClick={() =>
              onChangeSettings({ musicEnabled: !settings.musicEnabled })
            }
            className={`relative inline-flex h-6 w-11 items-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
              settings.musicEnabled
                ? 'border-[#2E5A44] bg-[#2E5A44]'
                : 'border-[#202923]/25 bg-[#EBE6D9]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 bg-[#F5F2EA] transition-transform ${
                settings.musicEnabled ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#202923]/12 bg-[#F5F2EA]/60 px-4 py-3">
          <label className="inline-flex cursor-pointer items-center gap-2 border border-[#202923]/25 bg-white px-3.5 py-2 text-xs font-medium text-[#202923] transition-colors hover:border-[#2E5A44] hover:text-[#2E5A44]">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {customAudio.uploadedMusicName
                ? 'Replace Music Track'
                : 'Upload Royalty-Free MP3 / WAV'}
            </span>
            <input
              type="file"
              accept="audio/*"
              disabled={disabled}
              onChange={handleUploadMusic}
              className="sr-only"
            />
          </label>

          {customAudio.uploadedMusicName ? (
            <div className="flex items-center gap-3 text-xs">
              <span className="font-mono text-[#2E5A44] truncate max-w-[190px]">
                {customAudio.uploadedMusicName}
              </span>
              <span className="font-mono text-[#899889] tabular-nums">
                {formatDuration(customAudio.uploadedMusicDuration)}
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={handleRemoveMusic}
                aria-label="Remove background music file"
                className="text-[#202923]/60 hover:text-[#9E2A2B]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <span className="text-xs text-[#202923]/65">
              Optional — upload any clean royalty-free instrumental MP3
            </span>
          )}
        </div>

        {settings.musicEnabled && (
          <div className="space-y-4 pt-1">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor="music-volume"
                  className="font-medium text-[#202923]/80"
                >
                  Music volume
                </label>
                <span
                  className="font-mono text-[#2E5A44] tabular-nums"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
              <input
                id="music-volume"
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={settings.musicVolume}
                disabled={disabled}
                onChange={(e) =>
                  onChangeSettings({
                    musicVolume: parseFloat(e.target.value),
                  })
                }
                className="editorial-slider w-full"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label
                    htmlFor="music-fade-in"
                    className="font-medium text-[#202923]/80"
                  >
                    Fade-in
                  </label>
                  <span
                    className="font-mono text-[#202923]/75 tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {settings.musicFadeInSec.toFixed(1)}s
                  </span>
                </div>
                <input
                  id="music-fade-in"
                  type="range"
                  min={0}
                  max={3}
                  step={0.2}
                  value={settings.musicFadeInSec}
                  disabled={disabled}
                  onChange={(e) =>
                    onChangeSettings({
                      musicFadeInSec: parseFloat(e.target.value),
                    })
                  }
                  className="editorial-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label
                    htmlFor="music-fade-out"
                    className="font-medium text-[#202923]/80"
                  >
                    Fade-out
                  </label>
                  <span
                    className="font-mono text-[#202923]/75 tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {settings.musicFadeOutSec.toFixed(1)}s
                  </span>
                </div>
                <input
                  id="music-fade-out"
                  type="range"
                  min={0}
                  max={4}
                  step={0.2}
                  value={settings.musicFadeOutSec}
                  disabled={disabled}
                  onChange={(e) =>
                    onChangeSettings({
                      musicFadeOutSec: parseFloat(e.target.value),
                    })
                  }
                  className="editorial-slider w-full"
                />
              </div>

              <div className="flex items-end pb-0.5">
                <label className="flex items-center gap-2 text-xs font-medium text-[#202923]/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.musicLoop}
                    disabled={disabled}
                    onChange={(e) =>
                      onChangeSettings({ musicLoop: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#2E5A44]"
                  />
                  <span>Loop music</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
