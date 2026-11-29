import { Play } from 'lucide-react';
import type { SceneDescriptor } from '../types/scene';
import { formatDuration } from '../engine/timeline';

interface SceneNavigatorProps {
  scenes: SceneDescriptor[];
  activeSceneIndex: number;
  totalDurationSec: number;
  disabled?: boolean;
  onSelectScene: (index: number) => void;
  onPreviewScene: (index: number) => void;
}

export function SceneNavigator({
  scenes,
  activeSceneIndex,
  totalDurationSec,
  disabled = false,
  onSelectScene,
  onPreviewScene,
}: SceneNavigatorProps) {
  return (
    <section
      aria-labelledby="scene-nav-heading"
      className="border border-[#202923]/14 bg-white p-3"
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3
          id="scene-nav-heading"
          className="font-mono text-[10px] font-medium tracking-[0.14em] uppercase text-[#202923]/70"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          Scenes
        </h3>
        <span
          className="font-mono text-[10px] text-[#2E5A44] tabular-nums"
          style={{ fontFamily: 'var(--font-mono)' }}
        >
          Est. {formatDuration(totalDurationSec)} · 1080×1920 · 30 FPS
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {scenes.map((scene) => {
          const isActive = scene.index === activeSceneIndex;
          return (
            <div
              key={scene.id}
              className={`flex flex-col border transition-colors ${
                isActive
                  ? 'border-[#2E5A44] bg-[#2E5A44] text-[#F5F2EA]'
                  : 'border-[#202923]/15 bg-[#F5F2EA]/50 text-[#202923] hover:border-[#202923]/40'
              }`}
            >
              <button
                type="button"
                disabled={disabled}
                aria-current={isActive ? 'step' : undefined}
                aria-label={`Select scene ${scene.numberLabel}: ${scene.title}`}
                onClick={() => onSelectScene(scene.index)}
                className="flex flex-1 flex-col items-start px-2 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#D9AC62] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span
                  className={`font-mono text-[10px] font-medium tabular-nums ${
                    isActive ? 'text-[#D9AC62]' : 'text-[#2E5A44]'
                  }`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {scene.numberLabel}
                </span>
                <span className="mt-0.5 text-[11px] font-medium leading-tight truncate w-full">
                  {scene.shortLabel}
                </span>
                <span
                  className={`mt-0.5 font-mono text-[10px] tabular-nums ${
                    isActive ? 'text-[#F5F2EA]/75' : 'text-[#899889]'
                  }`}
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {formatDuration(scene.durationSec)}
                </span>
              </button>

              <button
                type="button"
                disabled={disabled}
                aria-label={`Play scene ${scene.numberLabel}: ${scene.title}`}
                onClick={() => onPreviewScene(scene.index)}
                className={`flex items-center justify-center border-t py-1 text-[10px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#D9AC62] disabled:cursor-not-allowed disabled:opacity-50 ${
                  isActive
                    ? 'border-[#F5F2EA]/18 text-[#F5F2EA]/85 hover:bg-[#224433]'
                    : 'border-[#202923]/10 text-[#202923]/65 hover:bg-[#EBE6D9] hover:text-[#202923]'
                }`}
              >
                <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
