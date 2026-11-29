import { Bookmark, Check, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import {
  generateHookAlternatives,
  HOOK_STYLES,
} from '../hookEngine/hookGenerator';
import type {
  HookOption,
  HookStyle,
  StudioProject,
} from '../weekdaySeries/types';

interface HookEnginePanelProps {
  project: StudioProject;
  canEditHooks: boolean;
  disabled?: boolean;
  onUpdateHooks: (
    nextHooks: StudioProject['hooks'],
    openingScenePatch?: { headline: string; narrationText: string; subtitleText: string }
  ) => void;
  onPreviewHookScene: () => void;
  onFocusField?: (section: string, field: string) => void;
}

export function HookEnginePanel({
  project,
  canEditHooks,
  disabled = false,
  onUpdateHooks,
  onPreviewHookScene,
  onFocusField,
}: HookEnginePanelProps) {
  const locked = disabled || !canEditHooks;
  const { hooks } = project;

  const handleSelectStyle = (style: HookStyle) => {
    const nextSeed = hooks.generationCount + 1;
    const fresh = generateHookAlternatives(
      project.seriesId,
      project.seriesData,
      style,
      nextSeed,
      hooks.options.map((o) => o.text)
    );
    onUpdateHooks({
      ...hooks,
      selectedStyle: style,
      options: fresh,
      generationCount: nextSeed,
    });
  };

  const handleRegenerate = () => {
    const nextSeed = hooks.generationCount + 1;
    const fresh = generateHookAlternatives(
      project.seriesId,
      project.seriesData,
      hooks.selectedStyle,
      nextSeed,
      hooks.options.map((o) => o.text)
    );
    onUpdateHooks({
      ...hooks,
      options: fresh,
      generationCount: nextSeed,
    });
  };

  const handleChooseHook = (opt: HookOption) => {
    onUpdateHooks(
      {
        ...hooks,
        selectedHookId: opt.id,
        selectedHookText: opt.text,
      },
      {
        headline: opt.text,
        narrationText: opt.text,
        subtitleText: opt.text,
      }
    );
  };

  const handleManualEdit = (nextText: string) => {
    onUpdateHooks(
      {
        ...hooks,
        selectedHookId: 'custom-hook',
        selectedHookText: nextText,
      },
      {
        headline: nextText,
        narrationText: nextText,
        subtitleText: nextText,
      }
    );
  };

  const handleToggleSave = (opt: HookOption) => {
    const exists = hooks.savedHooks.some(
      (h) => h.text.trim().toLowerCase() === opt.text.trim().toLowerCase()
    );
    const nextSaved = exists
      ? hooks.savedHooks.filter(
          (h) => h.text.trim().toLowerCase() !== opt.text.trim().toLowerCase()
        )
      : [{ ...opt, saved: true }, ...hooks.savedHooks].slice(0, 12);

    onUpdateHooks({
      ...hooks,
      savedHooks: nextSaved,
    });
  };

  return (
    <section aria-labelledby="hook-engine-heading" className="space-y-4 border border-[#202923]/14 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#202923]/10 pb-3.5">
        <div>
          <p
            className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#2E5A44]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            02 · The Hook Engine
          </p>
          <h2
            id="hook-engine-heading"
            className="mt-0.5 text-xl font-semibold tracking-tight text-[#202923]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Opening Hook Generator
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={locked}
            onClick={handleRegenerate}
            className="inline-flex items-center gap-1.5 bg-[#202923] px-3.5 py-2 text-xs font-medium text-[#F5F2EA] transition-colors hover:bg-[#2E5A44] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Regenerate Hooks</span>
          </button>
          <button
            type="button"
            onClick={onPreviewHookScene}
            className="inline-flex items-center gap-1.5 border border-[#202923]/20 bg-[#F5F2EA]/70 px-3 py-2 text-xs font-medium text-[#202923] transition-colors hover:border-[#2E5A44] hover:text-[#2E5A44]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Preview Scene 01</span>
          </button>
        </div>
      </div>

      {/* 9 Hook Styles Selector */}
      <div>
        <p className="mb-2 text-xs font-medium text-[#202923]/75">
          Hook style (generates context-aware alternatives for this weekday)
        </p>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {HOOK_STYLES.map((style) => {
            const active = hooks.selectedStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                disabled={locked}
                title={style.description}
                onClick={() => handleSelectStyle(style.id)}
                className={`border px-2.5 py-1.5 text-left text-[11px] font-medium transition-colors disabled:opacity-50 ${
                  active
                    ? 'border-[#2E5A44] bg-[#2E5A44] text-[#F5F2EA]'
                    : 'border-[#202923]/16 bg-[#F5F2EA]/40 text-[#202923]/80 hover:border-[#202923]/40'
                }`}
              >
                {style.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Hook Manual Editor */}
      <div className="border border-[#2E5A44]/30 bg-[#F5F2EA]/65 p-3.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="active-hook-input"
            className="font-mono text-[10px] font-medium tracking-[0.12em] uppercase text-[#2E5A44]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Selected Opening Hook (Synced to Scene 01 & Script)
          </label>
          <button
            type="button"
            disabled={locked || !hooks.selectedHookText.trim()}
            onClick={() =>
              handleToggleSave({
                id: `saved-${Date.now()}`,
                style: hooks.selectedStyle,
                text: hooks.selectedHookText,
                isCustom: true,
              })
            }
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#202923]/75 hover:text-[#2E5A44] disabled:opacity-45"
          >
            <Bookmark className="h-3 w-3" aria-hidden="true" />
            <span>Save for later</span>
          </button>
        </div>
        <textarea
          id="active-hook-input"
          rows={2}
          value={hooks.selectedHookText}
          disabled={locked}
          onFocus={() => onFocusField?.('hooks', 'hooks.selectedHookText')}
          onChange={(e) => handleManualEdit(e.target.value)}
          className="w-full border border-[#202923]/18 bg-white px-3 py-2 text-sm font-medium text-[#202923] focus:border-[#2E5A44] focus:outline-none disabled:opacity-65"
        />
      </div>

      {/* Generated Alternatives List */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#202923]/70">
          Alternative hooks — click any option to apply it immediately:
        </p>
        <div className="space-y-2">
          {hooks.options.map((opt) => {
            const isSelected =
              hooks.selectedHookText.trim() === opt.text.trim();
            const isSaved = hooks.savedHooks.some(
              (s) => s.text.trim().toLowerCase() === opt.text.trim().toLowerCase()
            );
            const styleLabel =
              HOOK_STYLES.find((s) => s.id === opt.style)?.label ?? opt.style;
            return (
              <div
                key={opt.id}
                className={`flex items-start justify-between gap-3 border p-3 transition-colors ${
                  isSelected
                    ? 'border-[#2E5A44] bg-[#2E5A44]/6'
                    : 'border-[#202923]/12 bg-white hover:border-[#202923]/35'
                }`}
              >
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => handleChooseHook(opt)}
                  className="flex-1 text-left disabled:cursor-not-allowed"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#2E5A44]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {styleLabel}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#2E5A44]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[#202923]">{opt.text}</p>
                </button>

                <button
                  type="button"
                  disabled={locked}
                  onClick={() => handleToggleSave(opt)}
                  aria-label={isSaved ? 'Remove saved hook' : 'Save hook for later'}
                  className={`p-1.5 transition-colors disabled:opacity-40 ${
                    isSaved
                      ? 'text-[#A96B1A]'
                      : 'text-[#202923]/40 hover:text-[#202923]'
                  }`}
                >
                  <Bookmark
                    className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Saved Hooks Tray */}
      {hooks.savedHooks.length > 0 && (
        <div className="border-t border-[#202923]/12 pt-4">
          <p
            className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#202923]/65"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            Saved Hooks ({hooks.savedHooks.length})
          </p>
          <div className="space-y-1.5">
            {hooks.savedHooks.map((saved) => (
              <div
                key={saved.id}
                className="flex items-center justify-between gap-2 border border-[#202923]/10 bg-[#F5F2EA]/50 px-3 py-2 text-xs"
              >
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => handleChooseHook(saved)}
                  className="flex-1 text-left text-[#202923] hover:text-[#2E5A44] disabled:opacity-60"
                >
                  {saved.text}
                </button>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => handleToggleSave(saved)}
                  aria-label="Delete saved hook"
                  className="text-[#202923]/45 hover:text-[#9E2A2B] disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
