import { Lock, RefreshCw, Sliders } from 'lucide-react';
import {
  SERIES_REGISTRY,
  WEEKDAY_ORDER,
} from '../weekdaySeries/seriesRegistry';
import type {
  AnimationStyle,
  CharacterMode,
  CreativeDirection,
  DifficultyLevel,
  FridayFluencyData,
  LanguageComplexity,
  MondayMindwordsData,
  ProjectMeta,
  SeriesContentMap,
  StudioProject,
  SubtitleStyle,
  ThursdayGramTherapyData,
  TransitionStyle,
  TuesdayTongueTwistersData,
  VideoTone,
  VisualStyle,
  WednesdayWordplayData,
  WeekdayId,
} from '../weekdaySeries/types';

interface SeriesWorkspaceProps {
  project: StudioProject;
  canEditMeta: boolean;
  canEditSeriesData: boolean;
  canEditCreative: boolean;
  canSwitchSeries: boolean;
  disabled?: boolean;
  onSwitchSeries: (seriesId: WeekdayId) => void;
  onUpdateMeta: (patch: Partial<ProjectMeta>, fieldKey: string) => void;
  onUpdateSeriesData: <K extends WeekdayId>(
    seriesId: K,
    patch: Partial<SeriesContentMap[K]>,
    fieldKey: string
  ) => void;
  onUpdateCreative: (patch: Partial<CreativeDirection>, fieldKey: string) => void;
  onRebuildScenes: () => void;
  onFocusField?: (section: string, field: string) => void;
}

const INPUT_CLASS =
  'w-full border border-[#202923]/18 bg-white px-3 py-2 text-sm text-[#202923] placeholder:text-[#202923]/35 focus:border-[#2E5A44] focus:outline-none disabled:bg-[#F5F2EA]/70 disabled:text-[#202923]/55 disabled:cursor-not-allowed';

const LABEL_CLASS = 'mb-1.5 block text-xs font-medium text-[#202923]/80';

export function SeriesWorkspace({
  project,
  canEditMeta,
  canEditSeriesData,
  canEditCreative,
  canSwitchSeries,
  disabled = false,
  onSwitchSeries,
  onUpdateMeta,
  onUpdateSeriesData,
  onUpdateCreative,
  onRebuildScenes,
  onFocusField,
}: SeriesWorkspaceProps) {
  const cfg = SERIES_REGISTRY[project.seriesId];
  const metaDisabled = disabled || !canEditMeta;
  const contentDisabled = disabled || !canEditSeriesData;
  const creativeDisabled = disabled || !canEditCreative;

  return (
    <section aria-labelledby="series-workspace-heading" className="space-y-6">
      {/* Series Identity Banner & Quick Weekday Switcher */}
      <div
        className="border border-[#202923]/16 p-5"
        style={{ backgroundColor: cfg.palette.surface }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p
              className="font-mono text-[11px] font-medium tracking-[0.16em] uppercase"
              style={{
                fontFamily: 'var(--font-mono)',
                color: cfg.palette.accent,
              }}
            >
              01 · {cfg.weekday.toUpperCase()} SERIES WORKSPACE
            </p>
            <h2
              id="series-workspace-heading"
              className="mt-1 text-2xl font-bold tracking-tight text-[#202923] sm:text-3xl"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {cfg.seriesName}
            </h2>
            <p className="mt-1 text-xs text-[#202923]/72">{cfg.tagline}</p>
          </div>

          {/* Weekday switcher tabs */}
          <div
            role="tablist"
            aria-label="Switch weekday series"
            className="flex flex-wrap border border-[#202923]/18 bg-white p-0.5"
          >
            {WEEKDAY_ORDER.map((id) => {
              const s = SERIES_REGISTRY[id];
              const active = project.seriesId === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={disabled || !canSwitchSeries}
                  onClick={() => onSwitchSeries(id)}
                  className={`px-2.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-wider transition-colors disabled:opacity-50 ${
                    active
                      ? 'text-[#F5F2EA]'
                      : 'text-[#202923]/70 hover:text-[#202923]'
                  }`}
                  style={
                    active
                      ? { backgroundColor: s.palette.accent, fontFamily: 'var(--font-mono)' }
                      : { fontFamily: 'var(--font-mono)' }
                  }
                >
                  {s.shortDay}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* A. Project Brief & Series-Specific Content Form */}
      <div className="space-y-5 border border-[#202923]/14 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#202923]/10 pb-3">
          <div>
            <h3 className="text-base font-semibold text-[#202923]">
              A. Content & Series Inputs
            </h3>
            <p className="text-xs text-[#202923]/62">
              Tailored specifically for {cfg.seriesName} ({cfg.category}).
            </p>
          </div>
          <div className="flex items-center gap-2">
            {contentDisabled && (
              <span className="inline-flex items-center gap-1 border border-[#202923]/18 bg-[#F5F2EA] px-2.5 py-1 font-mono text-[10px] uppercase text-[#202923]/70">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Read-Only
              </span>
            )}
            <button
              type="button"
              disabled={contentDisabled}
              onClick={onRebuildScenes}
              className="inline-flex items-center gap-1.5 border border-[#202923]/22 bg-[#F5F2EA]/70 px-3 py-1.5 text-xs font-medium text-[#202923] transition-colors hover:border-[#2E5A44] hover:text-[#2E5A44] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Sync Fields → Scenes</span>
            </button>
          </div>
        </div>

        {/* Core Project Metadata */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="project-title" className={LABEL_CLASS}>
              Video title
            </label>
            <input
              id="project-title"
              type="text"
              value={project.meta.title}
              disabled={metaDisabled}
              onFocus={() => onFocusField?.('content', 'meta.title')}
              onChange={(e) => onUpdateMeta({ title: e.target.value }, 'meta.title')}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="project-topic" className={LABEL_CLASS}>
              Main topic
            </label>
            <input
              id="project-topic"
              type="text"
              value={project.meta.topic}
              disabled={metaDisabled}
              onFocus={() => onFocusField?.('content', 'meta.topic')}
              onChange={(e) => onUpdateMeta({ topic: e.target.value }, 'meta.topic')}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="project-audience" className={LABEL_CLASS}>
              Target audience
            </label>
            <input
              id="project-audience"
              type="text"
              value={project.meta.targetAudience}
              disabled={metaDisabled}
              onFocus={() => onFocusField?.('content', 'meta.targetAudience')}
              onChange={(e) =>
                onUpdateMeta({ targetAudience: e.target.value }, 'meta.targetAudience')
              }
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="project-difficulty" className={LABEL_CLASS}>
              Difficulty level
            </label>
            <select
              id="project-difficulty"
              value={project.meta.difficulty}
              disabled={metaDisabled}
              onChange={(e) =>
                onUpdateMeta(
                  { difficulty: e.target.value as DifficultyLevel },
                  'meta.difficulty'
                )
              }
              className={INPUT_CLASS}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="upper-intermediate">Upper-Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div>
            <label htmlFor="project-complexity" className={LABEL_CLASS}>
              Language complexity
            </label>
            <select
              id="project-complexity"
              value={project.meta.complexity}
              disabled={metaDisabled}
              onChange={(e) =>
                onUpdateMeta(
                  { complexity: e.target.value as LanguageComplexity },
                  'meta.complexity'
                )
              }
              className={INPUT_CLASS}
            >
              <option value="everyday">Everyday Natural</option>
              <option value="expressive">Expressive & Vivid</option>
              <option value="academic-ielts">Academic IELTS</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="project-objective" className={LABEL_CLASS}>
            Learning objective
          </label>
          <input
            id="project-objective"
            type="text"
            value={project.meta.learningObjective}
            disabled={metaDisabled}
            onFocus={() => onFocusField?.('content', 'meta.learningObjective')}
            onChange={(e) =>
              onUpdateMeta({ learningObjective: e.target.value }, 'meta.learningObjective')
            }
            className={INPUT_CLASS}
          />
        </div>

        {/* Conditional Series-Specific Fields */}
        <div className="border-t border-[#202923]/10 pt-5">
          {project.seriesId === 'monday' && (
            <MondayFields
              data={project.seriesData.monday}
              disabled={contentDisabled}
              onChange={(patch, key) => onUpdateSeriesData('monday', patch, key)}
              onFocusField={onFocusField}
            />
          )}
          {project.seriesId === 'tuesday' && (
            <TuesdayFields
              data={project.seriesData.tuesday}
              disabled={contentDisabled}
              onChange={(patch, key) => onUpdateSeriesData('tuesday', patch, key)}
              onFocusField={onFocusField}
            />
          )}
          {project.seriesId === 'wednesday' && (
            <WednesdayFields
              data={project.seriesData.wednesday}
              disabled={contentDisabled}
              onChange={(patch, key) => onUpdateSeriesData('wednesday', patch, key)}
              onFocusField={onFocusField}
            />
          )}
          {project.seriesId === 'thursday' && (
            <ThursdayFields
              data={project.seriesData.thursday}
              disabled={contentDisabled}
              onChange={(patch, key) => onUpdateSeriesData('thursday', patch, key)}
              onFocusField={onFocusField}
            />
          )}
          {project.seriesId === 'friday' && (
            <FridayFields
              data={project.seriesData.friday}
              disabled={contentDisabled}
              onChange={(patch, key) => onUpdateSeriesData('friday', patch, key)}
              onFocusField={onFocusField}
            />
          )}
        </div>
      </div>

      {/* B. Creative Direction Controls */}
      <div className="space-y-4 border border-[#202923]/14 bg-white p-5">
        <div className="flex items-center justify-between border-b border-[#202923]/10 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#2E5A44]" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#202923]">
              B. Creative Direction
            </h3>
          </div>
          {creativeDisabled && (
            <span className="font-mono text-[10px] uppercase text-[#202923]/55">
              Editor / Host Only
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="creative-tone" className={LABEL_CLASS}>
              Video tone
            </label>
            <select
              id="creative-tone"
              value={project.creative.tone}
              disabled={creativeDisabled}
              onChange={(e) =>
                onUpdateCreative({ tone: e.target.value as VideoTone }, 'creative.tone')
              }
              className={INPUT_CLASS}
            >
              <option value="editorial">Refined Editorial</option>
              <option value="playful">Playful & Witty</option>
              <option value="energetic">Energetic Reels</option>
              <option value="conversational">Warm Conversational</option>
              <option value="academic">Structured Academic</option>
            </select>
          </div>

          <div>
            <label htmlFor="creative-visual" className={LABEL_CLASS}>
              Visual style
            </label>
            <select
              id="creative-visual"
              value={project.creative.visualStyle}
              disabled={creativeDisabled}
              onChange={(e) =>
                onUpdateCreative(
                  { visualStyle: e.target.value as VisualStyle },
                  'creative.visualStyle'
                )
              }
              className={INPUT_CLASS}
            >
              <option value="editorial-ivory">Editorial Ivory (Mindwords)</option>
              <option value="warm-ochre">Warm Ochre (Tongue Twisters)</option>
              <option value="botanical-green">Botanical Green (Wordplay)</option>
              <option value="high-contrast">Diagnostic Contrast (Gram Therapy)</option>
              <option value="studio-charcoal">Slate Academic (Fluency)</option>
            </select>
          </div>

          <div>
            <label htmlFor="creative-character" className={LABEL_CLASS}>
              Character / Host cue
            </label>
            <select
              id="creative-character"
              value={project.creative.characterMode}
              disabled={creativeDisabled}
              onChange={(e) =>
                onUpdateCreative(
                  { characterMode: e.target.value as CharacterMode },
                  'creative.characterMode'
                )
              }
              className={INPUT_CLASS}
            >
              <option value="none">Pure Editorial Typography</option>
              <option value="kabir-host">Kabir · Campus Host Badge</option>
              <option value="dual-dialogue">Dual Dialogue Speakers</option>
              <option value="coach-badge">IELTS Speaking Coach Badge</option>
            </select>
          </div>

          <div>
            <label htmlFor="creative-animation" className={LABEL_CLASS}>
              Animation style
            </label>
            <select
              id="creative-animation"
              value={project.creative.animationStyle}
              disabled={creativeDisabled}
              onChange={(e) =>
                onUpdateCreative(
                  { animationStyle: e.target.value as AnimationStyle },
                  'creative.animationStyle'
                )
              }
              className={INPUT_CLASS}
            >
              <option value="editorial-fade">Editorial Glide</option>
              <option value="kinetic-slide">Kinetic Slide</option>
              <option value="typewriter-reveal">Typewriter Reveal</option>
              <option value="snappy-pop">Snappy Pop</option>
            </select>
          </div>

          <div>
            <label htmlFor="creative-subtitles" className={LABEL_CLASS}>
              Subtitle style
            </label>
            <select
              id="creative-subtitles"
              value={project.creative.subtitleStyle}
              disabled={creativeDisabled}
              onChange={(e) =>
                onUpdateCreative(
                  { subtitleStyle: e.target.value as SubtitleStyle },
                  'creative.subtitleStyle'
                )
              }
              className={INPUT_CLASS}
            >
              <option value="editorial-bar">Editorial Bar (High Contrast)</option>
              <option value="highlighted-word">Active Word Highlight</option>
              <option value="minimal-caption">Minimal Clean Caption</option>
              <option value="off">Subtitles Off</option>
            </select>
          </div>

          <div>
            <label htmlFor="creative-transition" className={LABEL_CLASS}>
              Default scene transition
            </label>
            <select
              id="creative-transition"
              value={project.creative.defaultTransition}
              disabled={creativeDisabled}
              onChange={(e) =>
                onUpdateCreative(
                  { defaultTransition: e.target.value as TransitionStyle },
                  'creative.defaultTransition'
                )
              }
              className={INPUT_CLASS}
            >
              <option value="crossfade">Smooth Crossfade</option>
              <option value="slide-up">Editorial Slide-Up</option>
              <option value="wipe-line">Clean Vertical Wipe</option>
              <option value="cut">Instant Cut</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="creative-cta" className={LABEL_CLASS}>
            Closing Call-to-Action (CTA)
          </label>
          <input
            id="creative-cta"
            type="text"
            value={project.creative.closingCta}
            disabled={creativeDisabled}
            onFocus={() => onFocusField?.('creative', 'creative.closingCta')}
            onChange={(e) =>
              onUpdateCreative({ closingCta: e.target.value }, 'creative.closingCta')
            }
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </section>
  );
}

function MondayFields({
  data,
  disabled,
  onChange,
  onFocusField,
}: {
  data: MondayMindwordsData;
  disabled: boolean;
  onChange: (patch: Partial<MondayMindwordsData>, key: string) => void;
  onFocusField?: (s: string, f: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="mon-format" className={LABEL_CLASS}>
            Mindwords format
          </label>
          <select
            id="mon-format"
            value={data.format}
            disabled={disabled}
            onChange={(e) =>
              onChange(
                { format: e.target.value as MondayMindwordsData['format'] },
                'monday.format'
              )
            }
            className={INPUT_CLASS}
          >
            <option value="ordinary-to-better">Ordinary word → Better word</option>
            <option value="basic-to-advanced">Basic expression → Advanced</option>
            <option value="weak-to-precise">Weak vocabulary → Precise</option>
            <option value="word-of-the-day">Word of the day</option>
            <option value="contextual-challenge">Contextual vocabulary challenge</option>
          </select>
        </div>
        <div>
          <label htmlFor="mon-ordinary" className={LABEL_CLASS}>
            Ordinary word / phrase
          </label>
          <input
            id="mon-ordinary"
            type="text"
            value={data.ordinaryWord}
            disabled={disabled}
            onFocus={() => onFocusField?.('monday', 'monday.ordinaryWord')}
            onChange={(e) => onChange({ ordinaryWord: e.target.value }, 'monday.ordinaryWord')}
            placeholder="e.g. Very tired"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="mon-upgraded" className={LABEL_CLASS}>
            Upgraded vocabulary word
          </label>
          <input
            id="mon-upgraded"
            type="text"
            value={data.upgradedWord}
            disabled={disabled}
            onFocus={() => onFocusField?.('monday', 'monday.upgradedWord')}
            onChange={(e) => onChange({ upgradedWord: e.target.value }, 'monday.upgradedWord')}
            placeholder="e.g. Exhausted"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="mon-pron" className={LABEL_CLASS}>
            Pronunciation (IPA)
          </label>
          <input
            id="mon-pron"
            type="text"
            value={data.pronunciation}
            disabled={disabled}
            onChange={(e) => onChange({ pronunciation: e.target.value }, 'monday.pronunciation')}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="mon-pos" className={LABEL_CLASS}>
            Part of speech
          </label>
          <input
            id="mon-pos"
            type="text"
            value={data.partOfSpeech}
            disabled={disabled}
            onChange={(e) => onChange({ partOfSpeech: e.target.value }, 'monday.partOfSpeech')}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="mon-syn" className={LABEL_CLASS}>
            Related synonyms
          </label>
          <input
            id="mon-syn"
            type="text"
            value={data.synonyms}
            disabled={disabled}
            onChange={(e) => onChange({ synonyms: e.target.value }, 'monday.synonyms')}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="mon-meaning" className={LABEL_CLASS}>
          Meaning & nuance
        </label>
        <textarea
          id="mon-meaning"
          rows={2}
          value={data.meaning}
          disabled={disabled}
          onFocus={() => onFocusField?.('monday', 'monday.meaning')}
          onChange={(e) => onChange({ meaning: e.target.value }, 'monday.meaning')}
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label htmlFor="mon-example" className={LABEL_CLASS}>
          Realistic example sentence
        </label>
        <textarea
          id="mon-example"
          rows={2}
          value={data.exampleSentence}
          disabled={disabled}
          onFocus={() => onFocusField?.('monday', 'monday.exampleSentence')}
          onChange={(e) => onChange({ exampleSentence: e.target.value }, 'monday.exampleSentence')}
          className={INPUT_CLASS}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="mon-challenge" className={LABEL_CLASS}>
            Quick audience challenge
          </label>
          <input
            id="mon-challenge"
            type="text"
            value={data.challengePrompt}
            disabled={disabled}
            onChange={(e) => onChange({ challengePrompt: e.target.value }, 'monday.challengePrompt')}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="mon-closing" className={LABEL_CLASS}>
            Memorable closing takeaway
          </label>
          <input
            id="mon-closing"
            type="text"
            value={data.closingNote}
            disabled={disabled}
            onChange={(e) => onChange({ closingNote: e.target.value }, 'monday.closingNote')}
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  );
}

function TuesdayFields({
  data,
  disabled,
  onChange,
  onFocusField,
}: {
  data: TuesdayTongueTwistersData;
  disabled: boolean;
  onChange: (patch: Partial<TuesdayTongueTwistersData>, key: string) => void;
  onFocusField?: (s: string, f: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tue-format" className={LABEL_CLASS}>
            Pronunciation challenge format
          </label>
          <select
            id="tue-format"
            value={data.format}
            disabled={disabled}
            onChange={(e) =>
              onChange(
                { format: e.target.value as TuesdayTongueTwistersData['format'] },
                'tuesday.format'
              )
            }
            className={INPUT_CLASS}
          >
            <option value="daily-twister">Daily tongue twister</option>
            <option value="tiered-challenge">Beginner → Advanced challenge</option>
            <option value="similar-sounds">Similar-sounding words</option>
            <option value="consonant-clusters">Difficult consonant combinations</option>
            <option value="speed-challenge">Speed escalation challenge</option>
            <option value="common-mispronunciation">Common pronunciation mistakes</option>
          </select>
        </div>
        <div>
          <label htmlFor="tue-sound" className={LABEL_CLASS}>
            Target sound / consonant trap
          </label>
          <input
            id="tue-sound"
            type="text"
            value={data.focusSound}
            disabled={disabled}
            onFocus={() => onFocusField?.('tuesday', 'tuesday.focusSound')}
            onChange={(e) => onChange({ focusSound: e.target.value }, 'tuesday.focusSound')}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="tue-twister" className={LABEL_CLASS}>
          Tongue twister line
        </label>
        <textarea
          id="tue-twister"
          rows={2}
          value={data.twisterText}
          disabled={disabled}
          onFocus={() => onFocusField?.('tuesday', 'tuesday.twisterText')}
          onChange={(e) => onChange({ twisterText: e.target.value }, 'tuesday.twisterText')}
          className={INPUT_CLASS}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tue-guide" className={LABEL_CLASS}>
            Mouth / lip placement guide
          </label>
          <input
            id="tue-guide"
            type="text"
            value={data.phoneticGuide}
            disabled={disabled}
            onChange={(e) => onChange({ phoneticGuide: e.target.value }, 'tuesday.phoneticGuide')}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="tue-levels" className={LABEL_CLASS}>
            Speed progression levels
          </label>
          <input
            id="tue-levels"
            type="text"
            value={data.speedLevels}
            disabled={disabled}
            onChange={(e) => onChange({ speedLevels: e.target.value }, 'tuesday.speedLevels')}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="tue-slow" className={LABEL_CLASS}>
          Slow breakdown demo cue
        </label>
        <input
          id="tue-slow"
          type="text"
          value={data.slowTip}
          disabled={disabled}
          onChange={(e) => onChange({ slowTip: e.target.value }, 'tuesday.slowTip')}
          className={INPUT_CLASS}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tue-challenge" className={LABEL_CLASS}>
            Audience challenge prompt
          </label>
          <input
            id="tue-challenge"
            type="text"
            value={data.audienceChallenge}
            disabled={disabled}
            onChange={(e) =>
              onChange({ audienceChallenge: e.target.value }, 'tuesday.audienceChallenge')
            }
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="tue-tip" className={LABEL_CLASS}>
            Pronunciation takeaway tip
          </label>
          <input
            id="tue-tip"
            type="text"
            value={data.pronunciationTip}
            disabled={disabled}
            onChange={(e) =>
              onChange({ pronunciationTip: e.target.value }, 'tuesday.pronunciationTip')
            }
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  );
}

function WednesdayFields({
  data,
  disabled,
  onChange,
  onFocusField,
}: {
  data: WednesdayWordplayData;
  disabled: boolean;
  onChange: (patch: Partial<WednesdayWordplayData>, key: string) => void;
  onFocusField?: (s: string, f: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="wed-format" className={LABEL_CLASS}>
            Wordplay format
          </label>
          <select
            id="wed-format"
            value={data.format}
            disabled={disabled}
            onChange={(e) =>
              onChange(
                { format: e.target.value as WednesdayWordplayData['format'] },
                'wednesday.format'
              )
            }
            className={INPUT_CLASS}
          >
            <option value="stop-saying-x">Stop saying X, say Y</option>
            <option value="basic-to-natural">Basic English → Natural English</option>
            <option value="repetitive-alternatives">Repetitive → Expressive</option>
            <option value="casual-vs-professional">Casual vs Professional</option>
            <option value="overused-words">Commonly overused words</option>
            <option value="natural-responses">Natural conversational responses</option>
          </select>
        </div>
        <div>
          <label htmlFor="wed-ord" className={LABEL_CLASS}>
            Ordinary expression to replace
          </label>
          <input
            id="wed-ord"
            type="text"
            value={data.ordinaryExpression}
            disabled={disabled}
            onFocus={() => onFocusField?.('wednesday', 'wednesday.ordinaryExpression')}
            onChange={(e) =>
              onChange({ ordinaryExpression: e.target.value }, 'wednesday.ordinaryExpression')
            }
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="wed-better" className={LABEL_CLASS}>
            Natural upgraded expression
          </label>
          <input
            id="wed-better"
            type="text"
            value={data.betterExpression}
            disabled={disabled}
            onFocus={() => onFocusField?.('wednesday', 'wednesday.betterExpression')}
            onChange={(e) =>
              onChange({ betterExpression: e.target.value }, 'wednesday.betterExpression')
            }
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="wed-why" className={LABEL_CLASS}>
            Why the original sounds repetitive or flat
          </label>
          <textarea
            id="wed-why"
            rows={2}
            value={data.whyUnnatural}
            disabled={disabled}
            onChange={(e) => onChange({ whyUnnatural: e.target.value }, 'wednesday.whyUnnatural')}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="wed-diff" className={LABEL_CLASS}>
            How the upgrade changes the tone
          </label>
          <textarea
            id="wed-diff"
            rows={2}
            value={data.differenceNote}
            disabled={disabled}
            onChange={(e) =>
              onChange({ differenceNote: e.target.value }, 'wednesday.differenceNote')
            }
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="wed-a" className={LABEL_CLASS}>
            Realistic conversation · Speaker A
          </label>
          <input
            id="wed-a"
            type="text"
            value={data.conversationSpeakerA}
            disabled={disabled}
            onChange={(e) =>
              onChange({ conversationSpeakerA: e.target.value }, 'wednesday.conversationSpeakerA')
            }
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="wed-b" className={LABEL_CLASS}>
            Realistic conversation · Speaker B (uses upgrade)
          </label>
          <input
            id="wed-b"
            type="text"
            value={data.conversationSpeakerB}
            disabled={disabled}
            onChange={(e) =>
              onChange({ conversationSpeakerB: e.target.value }, 'wednesday.conversationSpeakerB')
            }
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="wed-challenge" className={LABEL_CLASS}>
          Audience swap challenge
        </label>
        <input
          id="wed-challenge"
          type="text"
          value={data.audienceChallenge}
          disabled={disabled}
          onChange={(e) =>
            onChange({ audienceChallenge: e.target.value }, 'wednesday.audienceChallenge')
          }
          className={INPUT_CLASS}
        />
      </div>
    </div>
  );
}

function ThursdayFields({
  data,
  disabled,
  onChange,
  onFocusField,
}: {
  data: ThursdayGramTherapyData;
  disabled: boolean;
  onChange: (patch: Partial<ThursdayGramTherapyData>, key: string) => void;
  onFocusField?: (s: string, f: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="thu-format" className={LABEL_CLASS}>
            Gram Therapy format
          </label>
          <select
            id="thu-format"
            value={data.format}
            disabled={disabled}
            onChange={(e) =>
              onChange(
                { format: e.target.value as ThursdayGramTherapyData['format'] },
                'thursday.format'
              )
            }
            className={INPUT_CLASS}
          >
            <option value="spot-the-mistake">Spot the mistake</option>
            <option value="incorrect-vs-correct">Incorrect vs Correct sentence</option>
            <option value="grammar-traps">Common grammar traps</option>
            <option value="tense-mistakes">Tense mistakes</option>
            <option value="subject-verb">Subject-verb agreement</option>
            <option value="prepositions">Prepositions</option>
            <option value="articles">Articles</option>
            <option value="conversational-grammar">Real-world conversational grammar</option>
          </select>
        </div>
        <div>
          <label htmlFor="thu-topic" className={LABEL_CLASS}>
            Grammar topic / trap
          </label>
          <input
            id="thu-topic"
            type="text"
            value={data.grammarTopic}
            disabled={disabled}
            onFocus={() => onFocusField?.('thursday', 'thursday.grammarTopic')}
            onChange={(e) => onChange({ grammarTopic: e.target.value }, 'thursday.grammarTopic')}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="thu-wrong" className={LABEL_CLASS}>
            Incorrect sentence (contains the mistake)
          </label>
          <textarea
            id="thu-wrong"
            rows={2}
            value={data.incorrectSentence}
            disabled={disabled}
            onFocus={() => onFocusField?.('thursday', 'thursday.incorrectSentence')}
            onChange={(e) =>
              onChange({ incorrectSentence: e.target.value }, 'thursday.incorrectSentence')
            }
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="thu-right" className={LABEL_CLASS}>
            Corrected sentence
          </label>
          <textarea
            id="thu-right"
            rows={2}
            value={data.correctSentence}
            disabled={disabled}
            onFocus={() => onFocusField?.('thursday', 'thursday.correctSentence')}
            onChange={(e) =>
              onChange({ correctSentence: e.target.value }, 'thursday.correctSentence')
            }
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="thu-rule" className={LABEL_CLASS}>
          Short rule explanation (why the mistake happens)
        </label>
        <textarea
          id="thu-rule"
          rows={2}
          value={data.ruleExplanation}
          disabled={disabled}
          onChange={(e) =>
            onChange({ ruleExplanation: e.target.value }, 'thursday.ruleExplanation')
          }
          className={INPUT_CLASS}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="thu-extra" className={LABEL_CLASS}>
            Additional practical example
          </label>
          <input
            id="thu-extra"
            type="text"
            value={data.extraExample}
            disabled={disabled}
            onChange={(e) => onChange({ extraExample: e.target.value }, 'thursday.extraExample')}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="thu-challenge" className={LABEL_CLASS}>
            Closing spot-the-mistake challenge
          </label>
          <input
            id="thu-challenge"
            type="text"
            value={data.challengeSentence}
            disabled={disabled}
            onChange={(e) =>
              onChange({ challengeSentence: e.target.value }, 'thursday.challengeSentence')
            }
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  );
}

function FridayFields({
  data,
  disabled,
  onChange,
  onFocusField,
}: {
  data: FridayFluencyData;
  disabled: boolean;
  onChange: (patch: Partial<FridayFluencyData>, key: string) => void;
  onFocusField?: (s: string, f: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="fri-format" className={LABEL_CLASS}>
            Speaking format
          </label>
          <select
            id="fri-format"
            value={data.format}
            disabled={disabled}
            onChange={(e) =>
              onChange(
                { format: e.target.value as FridayFluencyData['format'] },
                'friday.format'
              )
            }
            className={INPUT_CLASS}
          >
            <option value="part-1">IELTS Speaking Part 1 question</option>
            <option value="part-2-cue-card">IELTS Speaking Part 2 cue card</option>
            <option value="part-3-discussion">IELTS Speaking Part 3 discussion</option>
            <option value="basic-vs-stronger">Basic vs Stronger Response</option>
            <option value="natural-fillers">Natural fillers & transitions</option>
            <option value="answer-upgrade">Answer improvement walkthrough</option>
            <option value="real-world-speaking">Real-world speaking situation</option>
          </select>
        </div>
        <div>
          <label htmlFor="fri-prompt" className={LABEL_CLASS}>
            IELTS Speaking prompt / cue card
          </label>
          <input
            id="fri-prompt"
            type="text"
            value={data.ieltsPrompt}
            disabled={disabled}
            onFocus={() => onFocusField?.('friday', 'friday.ieltsPrompt')}
            onChange={(e) => onChange({ ieltsPrompt: e.target.value }, 'friday.ieltsPrompt')}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="fri-weak" className={LABEL_CLASS}>
            Weak / basic answer
          </label>
          <textarea
            id="fri-weak"
            rows={3}
            value={data.weakAnswer}
            disabled={disabled}
            onFocus={() => onFocusField?.('friday', 'friday.weakAnswer')}
            onChange={(e) => onChange({ weakAnswer: e.target.value }, 'friday.weakAnswer')}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="fri-upgraded" className={LABEL_CLASS}>
            Upgraded fluent answer
          </label>
          <textarea
            id="fri-upgraded"
            rows={3}
            value={data.upgradedAnswer}
            disabled={disabled}
            onFocus={() => onFocusField?.('friday', 'friday.upgradedAnswer')}
            onChange={(e) => onChange({ upgradedAnswer: e.target.value }, 'friday.upgradedAnswer')}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="fri-expr" className={LABEL_CLASS}>
          Useful expressions & transitions
        </label>
        <input
          id="fri-expr"
          type="text"
          value={data.usefulExpressions}
          disabled={disabled}
          onChange={(e) =>
            onChange({ usefulExpressions: e.target.value }, 'friday.usefulExpressions')
          }
          className={INPUT_CLASS}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="fri-note" className={LABEL_CLASS}>
            Fluency improvement explanation (no unverified band claims)
          </label>
          <textarea
            id="fri-note"
            rows={2}
            value={data.fluencyImprovementNote}
            disabled={disabled}
            onChange={(e) =>
              onChange({ fluencyImprovementNote: e.target.value }, 'friday.fluencyImprovementNote')
            }
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="fri-model" className={LABEL_CLASS}>
            Final model response highlight
          </label>
          <textarea
            id="fri-model"
            rows={2}
            value={data.finalModelResponse}
            disabled={disabled}
            onChange={(e) =>
              onChange({ finalModelResponse: e.target.value }, 'friday.finalModelResponse')
            }
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  );
}
