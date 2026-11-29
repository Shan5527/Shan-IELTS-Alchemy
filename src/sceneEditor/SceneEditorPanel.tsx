import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Film,
  Play,
  Plus,
  Subtitles,
  Trash2,
} from 'lucide-react';
import { formatDuration } from '../engine/timeline';
import type {
  AnimationStyle,
  CharacterMode,
  SceneVisualAsset,
  StudioScene,
  TransitionStyle,
} from '../weekdaySeries/types';
import {
  buildSubtitleTimeline,
  createBlankCustomScene,
  type StudioTimelinePlan,
} from './sceneTimeline';

interface SceneEditorPanelProps {
  timeline: StudioTimelinePlan;
  activeSceneIndex: number;
  canEditScript: boolean;
  canEditStructure: boolean;
  disabled?: boolean;
  onSelectScene: (index: number) => void;
  onPreviewScene: (index: number) => void;
  onUpdateScene: (
    sceneId: string,
    patch: Partial<StudioScene>,
    fieldKey: string,
    isScriptOnly: boolean
  ) => void;
  onAddScene: (scene: StudioScene) => void;
  onDeleteScene: (sceneId: string) => void;
  onReorderScene: (fromIndex: number, toIndex: number) => void;
  onFocusField?: (section: string, field: string) => void;
}

const INPUT_CLS =
  'w-full border border-[#202923]/18 bg-white px-3 py-2 text-sm text-[#202923] focus:border-[#2E5A44] focus:outline-none disabled:bg-[#F5F2EA]/70 disabled:text-[#202923]/55';

export function SceneEditorPanel({
  timeline,
  activeSceneIndex,
  canEditScript,
  canEditStructure,
  disabled = false,
  onSelectScene,
  onPreviewScene,
  onUpdateScene,
  onAddScene,
  onDeleteScene,
  onReorderScene,
  onFocusField,
}: SceneEditorPanelProps) {
  const [tab, setTab] = useState<'scenes' | 'script'>('scenes');
  const activeScene = timeline.scenes[activeSceneIndex] ?? timeline.scenes[0];
  const subtitles = buildSubtitleTimeline(timeline);

  const scriptLocked = disabled || !canEditScript;
  const structureLocked = disabled || !canEditStructure;

  return (
    <section
      aria-labelledby="scene-editor-heading"
      className="space-y-4 border border-[#202923]/14 bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#202923]/10 pb-3.5">
        <div>
          <p
            className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#2E5A44]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            03 · Scene & Script Studio
          </p>
          <h2
            id="scene-editor-heading"
            className="mt-0.5 text-xl font-semibold tracking-tight text-[#202923]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Scene Editor & Subtitle Timeline
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Scene editor view"
            className="grid grid-cols-2 border border-[#202923]/18 bg-[#F5F2EA] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'scenes'}
              onClick={() => setTab('scenes')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${
                tab === 'scenes'
                  ? 'bg-[#202923] text-[#F5F2EA]'
                  : 'text-[#202923]/75 hover:text-[#202923]'
              }`}
            >
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Scenes ({timeline.scenes.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'script'}
              onClick={() => setTab('script')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${
                tab === 'script'
                  ? 'bg-[#202923] text-[#F5F2EA]'
                  : 'text-[#202923]/75 hover:text-[#202923]'
              }`}
            >
              <Subtitles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Script & Subtitles</span>
            </button>
          </div>

          <button
            type="button"
            disabled={structureLocked || timeline.scenes.length >= 10}
            onClick={() => {
              const newScene = createBlankCustomScene(timeline.scenes.length);
              onAddScene(newScene);
              onSelectScene(timeline.scenes.length);
            }}
            className="inline-flex items-center gap-1 bg-[#2E5A44] px-3 py-1.5 text-xs font-medium text-[#F5F2EA] transition-colors hover:bg-[#202923] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Scene</span>
          </button>
        </div>
      </div>

      {/* Horizontal Scene Strip with Reorder, Preview, Delete */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#202923]/65">
          <span>Select a scene to edit or reorder</span>
          <span
            className="font-mono tabular-nums"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Total {formatDuration(timeline.totalDurationSec)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {timeline.scenes.map((scene, idx) => {
            const isSelected = idx === activeSceneIndex;
            return (
              <div
                key={scene.id}
                className={`flex items-center justify-between gap-2 border px-3 py-2 transition-colors ${
                  isSelected
                    ? 'border-[#2E5A44] bg-[#2E5A44]/8'
                    : 'border-[#202923]/12 bg-[#F5F2EA]/35 hover:border-[#202923]/35'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectScene(idx)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono text-[11px] font-semibold text-[#2E5A44] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {scene.numberLabel}
                    </span>
                    <span className="truncate text-xs font-semibold text-[#202923]">
                      {scene.title}
                    </span>
                    <span
                      className="ml-auto font-mono text-[10px] text-[#202923]/55 tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {formatDuration(scene.durationSec)}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#202923]/65">
                    {scene.headline}
                  </p>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Preview scene ${scene.numberLabel}`}
                    onClick={() => onPreviewScene(idx)}
                    className="p-1 text-[#202923]/70 hover:text-[#2E5A44]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move scene ${scene.numberLabel} up`}
                    disabled={structureLocked || idx === 0}
                    onClick={() => {
                      onReorderScene(idx, idx - 1);
                      onSelectScene(idx - 1);
                    }}
                    className="p-1 text-[#202923]/60 hover:text-[#202923] disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move scene ${scene.numberLabel} down`}
                    disabled={structureLocked || idx === timeline.scenes.length - 1}
                    onClick={() => {
                      onReorderScene(idx, idx + 1);
                      onSelectScene(idx + 1);
                    }}
                    className="p-1 text-[#202923]/60 hover:text-[#202923] disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete scene ${scene.numberLabel}`}
                    disabled={structureLocked || timeline.scenes.length <= 1}
                    onClick={() => {
                      onDeleteScene(scene.id);
                      onSelectScene(Math.max(0, idx - 1));
                    }}
                    className="p-1 text-[#202923]/50 hover:text-[#9E2A2B] disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Scene Detailed Editor */}
      {tab === 'scenes' && activeScene && (
        <div className="space-y-4 border-t border-[#202923]/12 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#202923]">
              Editing Scene {activeScene.numberLabel} — {activeScene.title}
            </h3>
            <span
              className="font-mono text-[11px] text-[#2E5A44] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {formatDuration(activeScene.startSec)} → {formatDuration(activeScene.endSec)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="scene-title-input" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Scene title
              </label>
              <input
                id="scene-title-input"
                type="text"
                value={activeScene.title}
                disabled={scriptLocked}
                onFocus={() => onFocusField?.('scene', `scene:${activeScene.id}:title`)}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { title: e.target.value, shortLabel: e.target.value.slice(0, 12) },
                    `scene:${activeScene.id}:title`,
                    true
                  )
                }
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label htmlFor="scene-kicker-input" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Top section kicker
              </label>
              <input
                id="scene-kicker-input"
                type="text"
                value={activeScene.kicker}
                disabled={scriptLocked}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { kicker: e.target.value },
                    `scene:${activeScene.id}:kicker`,
                    true
                  )
                }
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="scene-headline-input" className="mb-1 block text-xs font-medium text-[#202923]/80">
              On-screen headline text
            </label>
            <textarea
              id="scene-headline-input"
              rows={2}
              value={activeScene.headline}
              disabled={scriptLocked}
              onFocus={() => onFocusField?.('scene', `scene:${activeScene.id}:headline`)}
              onChange={(e) =>
                onUpdateScene(
                  activeScene.id,
                  { headline: e.target.value },
                  `scene:${activeScene.id}:headline`,
                  true
                )
              }
              className={INPUT_CLS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="scene-subtext-input" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Supporting text
              </label>
              <textarea
                id="scene-subtext-input"
                rows={2}
                value={activeScene.subtext}
                disabled={scriptLocked}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { subtext: e.target.value },
                    `scene:${activeScene.id}:subtext`,
                    true
                  )
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label htmlFor="scene-highlight-input" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Highlighted keyword / phrase
              </label>
              <input
                id="scene-highlight-input"
                type="text"
                value={activeScene.highlightPhrase}
                disabled={scriptLocked}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { highlightPhrase: e.target.value },
                    `scene:${activeScene.id}:highlight`,
                    true
                  )
                }
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="scene-narration-input" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Voiceover narration script
              </label>
              <textarea
                id="scene-narration-input"
                rows={2}
                value={activeScene.narrationText}
                disabled={scriptLocked}
                onFocus={() => onFocusField?.('scene', `scene:${activeScene.id}:narration`)}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { narrationText: e.target.value },
                    `scene:${activeScene.id}:narration`,
                    true
                  )
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label htmlFor="scene-subtitle-input" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Synchronized subtitle line
              </label>
              <textarea
                id="scene-subtitle-input"
                rows={2}
                value={activeScene.subtitleText}
                disabled={scriptLocked}
                onFocus={() => onFocusField?.('scene', `scene:${activeScene.id}:subtitle`)}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { subtitleText: e.target.value },
                    `scene:${activeScene.id}:subtitle`,
                    true
                  )
                }
                className={INPUT_CLS}
              />
            </div>
          </div>

          {/* Visual Asset, Duration, Animation, Transition */}
          <div className="grid grid-cols-1 gap-4 border-t border-[#202923]/10 pt-4 sm:grid-cols-4">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label htmlFor="scene-duration-slider" className="font-medium text-[#202923]/80">
                  Duration
                </label>
                <span className="font-mono text-[#2E5A44] tabular-nums">
                  {activeScene.durationSec.toFixed(1)}s
                </span>
              </div>
              <input
                id="scene-duration-slider"
                type="range"
                min={2.5}
                max={12}
                step={0.2}
                value={activeScene.durationSec}
                disabled={structureLocked}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { durationSec: parseFloat(e.target.value) },
                    `scene:${activeScene.id}:duration`,
                    false
                  )
                }
                className="editorial-slider w-full"
              />
            </div>

            <div>
              <label htmlFor="scene-visual-select" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Background visual
              </label>
              <select
                id="scene-visual-select"
                value={activeScene.visualAsset}
                disabled={structureLocked}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    {
                      visualAsset: e.target.value as SceneVisualAsset,
                      darkPlate: e.target.value === 'dark-spotlight',
                    },
                    `scene:${activeScene.id}:visual`,
                    false
                  )
                }
                className={INPUT_CLS}
              >
                <option value="editorial-paper">Editorial Paper</option>
                <option value="contrast-split">Before / After Split</option>
                <option value="phonetic-wave">Phonetic Waveform</option>
                <option value="dialogue-cards">Dialogue Cards</option>
                <option value="grammar-diagnosis">Grammar Rule Margin</option>
                <option value="fluency-stage">Fluency Column</option>
                <option value="dark-spotlight">Dark Charcoal Plate</option>
              </select>
            </div>

            <div>
              <label htmlFor="scene-anim-select" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Animation
              </label>
              <select
                id="scene-anim-select"
                value={activeScene.animation}
                disabled={structureLocked}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { animation: e.target.value as AnimationStyle },
                    `scene:${activeScene.id}:animation`,
                    false
                  )
                }
                className={INPUT_CLS}
              >
                <option value="editorial-fade">Editorial Glide</option>
                <option value="kinetic-slide">Kinetic Slide</option>
                <option value="typewriter-reveal">Typewriter</option>
                <option value="snappy-pop">Snappy Pop</option>
              </select>
            </div>

            <div>
              <label htmlFor="scene-trans-select" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Transition in
              </label>
              <select
                id="scene-trans-select"
                value={activeScene.transition}
                disabled={structureLocked}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { transition: e.target.value as TransitionStyle },
                    `scene:${activeScene.id}:transition`,
                    false
                  )
                }
                className={INPUT_CLS}
              >
                <option value="crossfade">Crossfade</option>
                <option value="slide-up">Slide Up</option>
                <option value="wipe-line">Vertical Wipe</option>
                <option value="cut">Hard Cut</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-56">
              <label htmlFor="scene-char-select" className="mb-1 block text-xs font-medium text-[#202923]/80">
                Scene character cue
              </label>
              <select
                id="scene-char-select"
                value={activeScene.characterCue}
                disabled={structureLocked}
                onChange={(e) =>
                  onUpdateScene(
                    activeScene.id,
                    { characterCue: e.target.value as CharacterMode },
                    `scene:${activeScene.id}:character`,
                    false
                  )
                }
                className={INPUT_CLS}
              >
                <option value="none">None</option>
                <option value="kabir-host">Kabir · Campus Host</option>
                <option value="dual-dialogue">Dual Dialogue</option>
                <option value="coach-badge">IELTS Speaking Coach</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Script & Subtitle Timeline Tab */}
      {tab === 'script' && (
        <div className="space-y-3 border-t border-[#202923]/12 pt-4">
          <p className="text-xs text-[#202923]/70">
            Synchronized scene-by-scene narration script and subtitle timeline. Scriptwriters and Editors can refine lines directly here.
          </p>
          <div className="space-y-2.5">
            {subtitles.map((cue, idx) => {
              const scene = timeline.scenes[idx];
              return (
                <div
                  key={cue.sceneId}
                  className="border border-[#202923]/12 bg-[#F5F2EA]/40 p-3"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span
                      className="font-mono font-semibold text-[#2E5A44] tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {cue.sceneNumber} · {scene.title}
                    </span>
                    <span
                      className="font-mono text-[11px] text-[#202923]/60 tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {formatDuration(cue.startSec)} – {formatDuration(cue.endSec)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[#202923]/65">
                        Narration
                      </label>
                      <textarea
                        rows={2}
                        value={scene.narrationText}
                        disabled={scriptLocked}
                        onChange={(e) =>
                          onUpdateScene(
                            scene.id,
                            { narrationText: e.target.value },
                            `scene:${scene.id}:narration`,
                            true
                          )
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[11px] text-[#202923]/65">
                        Subtitle
                      </label>
                      <textarea
                        rows={2}
                        value={scene.subtitleText}
                        disabled={scriptLocked}
                        onChange={(e) =>
                          onUpdateScene(
                            scene.id,
                            { subtitleText: e.target.value },
                            `scene:${scene.id}:subtitle`,
                            true
                          )
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
