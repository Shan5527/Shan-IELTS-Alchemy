import type { AudioSettings } from '../types/content';

export type WeekdayId =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'upper-intermediate' | 'advanced';
export type LanguageComplexity = 'everyday' | 'expressive' | 'academic-ielts';
export type VideoTone = 'editorial' | 'playful' | 'energetic' | 'conversational' | 'academic';
export type VisualStyle =
  | 'editorial-ivory'
  | 'studio-charcoal'
  | 'botanical-green'
  | 'warm-ochre'
  | 'high-contrast';
export type AnimationStyle = 'editorial-fade' | 'kinetic-slide' | 'typewriter-reveal' | 'snappy-pop';
export type TransitionStyle = 'crossfade' | 'slide-up' | 'wipe-line' | 'cut';
export type SubtitleStyle = 'editorial-bar' | 'minimal-caption' | 'highlighted-word' | 'off';
export type CharacterMode = 'none' | 'kabir-host' | 'dual-dialogue' | 'coach-badge';
export type SoundEffectCue = 'none' | 'soft-chime' | 'pop-reveal' | 'buzzer-mistake' | 'tick-challenge';

export type HookStyle =
  | 'curiosity'
  | 'unexpected'
  | 'relatable'
  | 'challenge'
  | 'humour'
  | 'common-mistake'
  | 'direct-question'
  | 'before-after'
  | 'controversial';

export interface HookOption {
  id: string;
  style: HookStyle;
  text: string;
  saved?: boolean;
  isCustom?: boolean;
}

export interface SeriesPalette {
  surface: string;
  surfaceAlt: string;
  ink: string;
  accent: string;
  accentSoft: string;
  highlight: string;
  darkPlate: string;
}

export interface SeriesConfig {
  id: WeekdayId;
  weekday: string;
  shortDay: string;
  seriesName: string;
  tagline: string;
  category: string;
  formatBadge: string;
  description: string;
  formats: string[];
  defaultTone: VideoTone;
  defaultVisualStyle: VisualStyle;
  palette: SeriesPalette;
}

export interface MondayMindwordsData {
  format:
    | 'ordinary-to-better'
    | 'basic-to-advanced'
    | 'weak-to-precise'
    | 'word-of-the-day'
    | 'contextual-challenge';
  ordinaryWord: string;
  upgradedWord: string;
  pronunciation: string;
  partOfSpeech: string;
  meaning: string;
  exampleSentence: string;
  synonyms: string;
  challengePrompt: string;
  closingNote: string;
}

export interface TuesdayTongueTwistersData {
  format:
    | 'daily-twister'
    | 'tiered-challenge'
    | 'similar-sounds'
    | 'consonant-clusters'
    | 'speed-challenge'
    | 'common-mispronunciation';
  focusSound: string;
  twisterText: string;
  phoneticGuide: string;
  slowTip: string;
  speedLevels: string;
  audienceChallenge: string;
  pronunciationTip: string;
}

export interface WednesdayWordplayData {
  format:
    | 'stop-saying-x'
    | 'basic-to-natural'
    | 'repetitive-alternatives'
    | 'casual-vs-professional'
    | 'overused-words'
    | 'natural-responses';
  ordinaryExpression: string;
  whyUnnatural: string;
  betterExpression: string;
  differenceNote: string;
  conversationSpeakerA: string;
  conversationSpeakerB: string;
  audienceChallenge: string;
}

export interface ThursdayGramTherapyData {
  format:
    | 'spot-the-mistake'
    | 'incorrect-vs-correct'
    | 'grammar-traps'
    | 'tense-mistakes'
    | 'subject-verb'
    | 'prepositions'
    | 'articles'
    | 'conversational-grammar';
  grammarTopic: string;
  incorrectSentence: string;
  correctSentence: string;
  ruleExplanation: string;
  extraExample: string;
  challengeSentence: string;
}

export interface FridayFluencyData {
  format:
    | 'part-1'
    | 'part-2-cue-card'
    | 'part-3-discussion'
    | 'basic-vs-stronger'
    | 'natural-fillers'
    | 'answer-upgrade'
    | 'real-world-speaking';
  ieltsPrompt: string;
  weakAnswer: string;
  upgradedAnswer: string;
  usefulExpressions: string;
  fluencyImprovementNote: string;
  finalModelResponse: string;
}

export interface SeriesContentMap {
  monday: MondayMindwordsData;
  tuesday: TuesdayTongueTwistersData;
  wednesday: WednesdayWordplayData;
  thursday: ThursdayGramTherapyData;
  friday: FridayFluencyData;
}

export interface ProjectMeta {
  title: string;
  topic: string;
  learningObjective: string;
  targetAudience: string;
  difficulty: DifficultyLevel;
  complexity: LanguageComplexity;
  targetDurationSec: number;
}

export interface CreativeDirection {
  tone: VideoTone;
  visualStyle: VisualStyle;
  narrationStyle: string;
  characterMode: CharacterMode;
  animationStyle: AnimationStyle;
  subtitleStyle: SubtitleStyle;
  defaultTransition: TransitionStyle;
  closingCta: string;
}

export type SceneVisualAsset =
  | 'editorial-paper'
  | 'contrast-split'
  | 'dark-spotlight'
  | 'phonetic-wave'
  | 'dialogue-cards'
  | 'grammar-diagnosis'
  | 'fluency-stage';

export interface StudioScene {
  id: string;
  role:
    | 'hook'
    | 'introduce'
    | 'reveal'
    | 'explain'
    | 'example'
    | 'challenge'
    | 'closing'
    | 'custom';
  title: string;
  shortLabel: string;
  durationSec: number;
  kicker: string;
  headline: string;
  subtext: string;
  highlightPhrase: string;
  secondaryText?: string;
  narrationText: string;
  subtitleText: string;
  visualAsset: SceneVisualAsset;
  characterCue: CharacterMode;
  animation: AnimationStyle;
  transition: TransitionStyle;
  sfx: SoundEffectCue;
  darkPlate?: boolean;
}

export interface StudioProject {
  id: string;
  seriesId: WeekdayId;
  meta: ProjectMeta;
  creative: CreativeDirection;
  seriesData: SeriesContentMap;
  hooks: {
    selectedStyle: HookStyle;
    selectedHookId: string;
    selectedHookText: string;
    options: HookOption[];
    savedHooks: HookOption[];
    generationCount: number;
  };
  scenes: StudioScene[];
  audioSettings: AudioSettings;
  updatedAt: number;
}
