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
  NarrationSource,
  VoiceTonePreset,
} from '../types/content';
import { AI_VOICE_OPTIONS, VOICE_TONE_PRESETS } from '../audio/ttsEngine';
import { decodeBlobToAudioBuffer, VoiceRecorder } from '../audio/voiceRecorder';
import { formatDuration } from '../engine/timeline';
import type { StudioScene } from '../weekdaySeries/types';
import { formatStudioCopyableScript } from '../sceneEditor/sceneTimeline';
import {
  fetchStudioAiNarrations,
  getCachedStudioNarration,
} from '../videoRenderer/weekdayAudioMixer';

interface StudioAudioPanelProps {
  scenes: StudioScene[];
  settings: AudioSettings;
  customAudio: CustomAudioAssets;
  canEditAudio: boolean;
  disabled?: boolean;
  onChangeSettings: (patch: Partial<AudioSettings>, fieldKey: string) => void;
  onChangeCustomAudio: (patch: Partial<CustomAudioAssets>) => void;
}

export function StudioAudioPanel({
  scenes,
  settings,
  customAudio,
  canEditAudio,
  disabled = false,
  onChangeSettings,
  onChangeCustomAudio,
}: StudioAudioPanelProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [samplePreviewUrl, setSamplePreviewUrl] = useState<string | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const recorderRef = useRef<VoiceRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  const locked = disabled || !canEditAudio;
  const copyableScript = useMemo(() => formatStudioCopyableScript(scenes), [scenes]);
  const firstSceneId = scenes[0]?.id;

  useEffect(() => {
    const cached = getCachedStudioNarration(
      scenes,
      settings.aiVoiceName,
      settings.voiceTonePreset
    );
    setSamplePreviewUrl(
      cached && firstSceneId ? cached.previewUrlBySceneId[firstSceneId] ?? null : null
    );
  }, [scenes, settings.aiVoiceName, settings.voiceTonePreset, firstSceneId]);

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
      const cached = await fetchStudioAiNarrations(
        scenes,
        settings.aiVoiceName,
        settings.voiceTonePreset
      );
      if (firstSceneId) {
        setSamplePreviewUrl(cached.previewUrlBySceneId[firstSceneId] ?? null);
      }
    } catch (err) {
      setAudioError(
        err instanceof Error ? err.message : 'Unable to generate AI studio voice.'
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
      setAudioError('Could not access clipboard. Select and copy the script text manually.');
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
          err instanceof Error ? err.message : 'Failed to save microphone recording.'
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
      setAudioError(err instanceof Error ? err.message : 'Could not access microphone.');
    }
  };

  const handleUploadNarration = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAudioError(null);
    const file = e.target.files?.[0];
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
      setAudioError('Could not decode that audio file. Please try MP3, WAV, OGG, or M4A.');
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadMusic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAudioError(null);
    const file = e.target.files?.[0];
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
      onChangeSettings({ musicEnabled: true }, 'audio.musicEnabled');
    } catch {
      setAudioError('Could not decode that music track. Please try MP3, WAV, OGG, or M4A.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <section aria-labelledby="audio-studio-heading" className="space-y-4">
      <div className="border-b border-[#202923]/12 pb-3">
        <p
          className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#2E5A44]"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          04 · Sound Design
        </p>
        <h2
          id="audio-studio-heading"
          className="mt-0.5 text-xl font-semibold tracking-tight text-[#202923]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Voice Narration & Background Music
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

      {/* Voice Narration */}
      <div className="space-y-4 border border-[#202923]/14 bg-white p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Volume2 className="h-4 w-4 text-[#2E5A44]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#202923]">Voice Narration</h3>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.narrationEnabled}
            aria-label="Enable voice narration"
            disabled={locked}
            onClick={() =>
              onChangeSettings(
                { narrationEnabled: !settings.narrationEnabled },
                'audio.narrationEnabled'
              )
            }
            className={`relative inline-flex h-6 w-11 items-center border transition-colors ${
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
                  disabled={locked}
                  onClick={() =>
                    onChangeSettings({ narrationSource: src.id }, 'audio.narrationSource')
                  }
                  className={`py-2 text-xs font-medium transition-colors whitespace-nowrap ${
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
                      htmlFor="studio-ai-voice"
                      className="mb-1.5 block text-xs font-medium text-[#202923]/80"
                    >
                      Neural studio voice
                    </label>
                    <select
                      id="studio-ai-voice"
                      value={settings.aiVoiceName}
                      disabled={locked || isGeneratingVoice}
                      onChange={(e) =>
                        onChangeSettings(
                          { aiVoiceName: e.target.value as AiVoiceName },
                          'audio.aiVoiceName'
                        )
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
                      htmlFor="studio-tone-preset"
                      className="mb-1.5 block text-xs font-medium text-[#202923]/80"
                    >
                      Tone & delivery style
                    </label>
                    <select
                      id="studio-tone-preset"
                      value={settings.voiceTonePreset}
                      disabled={locked || isGeneratingVoice}
                      onChange={(e) =>
                        onChangeSettings(
                          { voiceTonePreset: e.target.value as VoiceTonePreset },
                          'audio.voiceTonePreset'
                        )
                      }
                      className="w-full border border-[#202923]/18 bg-[#F5F2EA]/50 px-3 py-2 text-sm text-[#202923] focus:border-[#2E5A44] focus:outline-none"
                    >
                      {VOICE_TONE_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-3 border border-[#202923]/12 bg-[#F5F2EA]/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={isGeneratingVoice || scenes.length === 0}
                      onClick={handleGenerateAiVoice}
                      className="inline-flex items-center gap-2 bg-[#202923] px-4 py-2 text-xs font-medium text-[#F5F2EA] transition-colors hover:bg-[#2E5A44] disabled:opacity-50"
                    >
                      {isGeneratingVoice ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          <span>Generating {scenes.length}-Scene Voiceover…</span>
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
                        ? `${scenes.length} scene clips ready`
                        : 'Generates automatically on Play or Export'}
                    </span>
                  </div>
                  {samplePreviewUrl && (
                    <audio controls src={samplePreviewUrl} className="h-9 w-full" />
                  )}
                </div>
              </div>
            )}

            {settings.narrationSource === 'upload' && (
              <div className="space-y-3 border border-[#202923]/12 bg-[#F5F2EA]/60 p-4">
                <div className="border border-[#202923]/14 bg-white p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span
                      className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#2E5A44]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      Full {scenes.length}-scene copyable script
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyScript}
                      className="inline-flex items-center gap-1.5 border border-[#202923]/18 bg-[#F5F2EA]/60 px-2.5 py-1 text-[11px] font-medium text-[#202923] hover:border-[#2E5A44] hover:text-[#2E5A44]"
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
                  <p className="max-h-28 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-[#202923]/80">
                    {copyableScript}
                  </p>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 border border-[#202923]/25 bg-white px-4 py-2 text-xs font-medium text-[#202923] hover:border-[#2E5A44] hover:text-[#2E5A44]">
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
                  <p className="font-mono text-xs text-[#2E5A44]">
                    {customAudio.uploadedNarrationName} ·{' '}
                    {formatDuration(customAudio.uploadedNarrationDuration)}
                  </p>
                )}
              </div>
            )}

            {settings.narrationSource === 'record' && (
              <div className="space-y-3 border border-[#202923]/12 bg-[#F5F2EA]/60 p-4">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={handleToggleRecording}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium ${
                    isRecording
                      ? 'bg-[#9E2A2B] text-white'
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
                      <span>Start Recording</span>
                    </>
                  )}
                </button>

                {customAudio.recordedNarrationUrl && (
                  <audio
                    controls
                    src={customAudio.recordedNarrationUrl}
                    className="h-9 w-full"
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="studio-speed">Playback pace</label>
                  <span className="font-mono text-[#2E5A44] tabular-nums">
                    {settings.narrationSpeed.toFixed(2)}×
                  </span>
                </div>
                <input
                  id="studio-speed"
                  type="range"
                  min={0.85}
                  max={1.2}
                  step={0.05}
                  value={settings.narrationSpeed}
                  disabled={locked}
                  onChange={(e) =>
                    onChangeSettings(
                      { narrationSpeed: parseFloat(e.target.value) },
                      'audio.narrationSpeed'
                    )
                  }
                  className="editorial-slider w-full"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="studio-voice-vol">Voice volume</label>
                  <span className="font-mono text-[#2E5A44] tabular-nums">
                    {Math.round(settings.voiceVolume * 100)}%
                  </span>
                </div>
                <input
                  id="studio-voice-vol"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.voiceVolume}
                  disabled={locked}
                  onChange={(e) =>
                    onChangeSettings(
                      { voiceVolume: parseFloat(e.target.value) },
                      'audio.voiceVolume'
                    )
                  }
                  className="editorial-slider w-full"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Background Music — Royalty-Free Upload Only */}
      <div className="space-y-3 border border-[#202923]/14 bg-white p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Music className="h-4 w-4 text-[#2E5A44]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#202923]">Background Music</h3>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.musicEnabled}
            aria-label="Enable background music"
            disabled={locked}
            onClick={() =>
              onChangeSettings(
                { musicEnabled: !settings.musicEnabled },
                'audio.musicEnabled'
              )
            }
            className={`relative inline-flex h-6 w-11 items-center border transition-colors ${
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
          <label className="inline-flex cursor-pointer items-center gap-2 border border-[#202923]/25 bg-white px-3.5 py-2 text-xs font-medium text-[#202923] hover:border-[#2E5A44] hover:text-[#2E5A44]">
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
            <div className="flex items-center gap-2 text-xs">
              <span className="max-w-[180px] truncate font-mono text-[#2E5A44]">
                {customAudio.uploadedMusicName}
              </span>
              <button
                type="button"
                aria-label="Remove background music"
                onClick={() => {
                  onChangeCustomAudio({
                    uploadedMusicFile: null,
                    uploadedMusicName: null,
                    uploadedMusicDuration: 0,
                  });
                  onChangeSettings({ musicEnabled: false }, 'audio.musicEnabled');
                }}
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
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <label htmlFor="studio-music-vol">Music volume</label>
              <span className="font-mono text-[#2E5A44] tabular-nums">
                {Math.round(settings.musicVolume * 100)}%
              </span>
            </div>
            <input
              id="studio-music-vol"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={settings.musicVolume}
              disabled={locked}
              onChange={(e) =>
                onChangeSettings(
                  { musicVolume: parseFloat(e.target.value) },
                  'audio.musicVolume'
                )
              }
              className="editorial-slider w-full"
            />
          </div>
        )}
      </div>
    </section>
  );
}
