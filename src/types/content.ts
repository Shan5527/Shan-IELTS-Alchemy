export type ContentType = 'vocabulary' | 'idiom';

export type PartOfSpeech =
  | 'Adjective'
  | 'Verb'
  | 'Noun'
  | 'Adverb'
  | 'Phrase';

export interface VocabularyContent {
  word: string;
  pronunciation: string;
  partOfSpeech: PartOfSpeech;
  meaning: string;
  example: string;
  synonyms: string;
  ieltsTip: string;
  hookText: string;
}

export interface IdiomContent {
  idiom: string;
  meaning: string;
  example: string;
  context: string;
  ieltsTip: string;
  hookText: string;
}

export interface LexiContentState {
  type: ContentType;
  vocabulary: VocabularyContent;
  idiom: IdiomContent;
}

export interface ValidationErrors {
  term?: string;
  meaning?: string;
  example?: string;
}

export type NarrationSource = 'ai-voice' | 'upload' | 'record';
export type AiVoiceName = 'Kore' | 'Zephyr' | 'Charon' | 'Puck' | 'Fenrir';
export type VoiceTonePreset =
  | 'ielts-instructor'
  | 'british-academic'
  | 'engaging-reels'
  | 'calm-storyteller';

export interface AudioSettings {
  narrationEnabled: boolean;
  narrationSource: NarrationSource;
  aiVoiceName: AiVoiceName;
  voiceTonePreset: VoiceTonePreset;
  voiceVolume: number; // 0 to 1
  narrationSpeed: number; // playback rate 0.85 to 1.20

  musicEnabled: boolean;
  musicVolume: number; // 0 to 1
  musicFadeInSec: number; // 0 to 3
  musicFadeOutSec: number; // 0 to 4
  musicLoop: boolean;
}

export interface CustomAudioAssets {
  recordedNarrationBlob: Blob | null;
  recordedNarrationUrl: string | null;
  recordedNarrationDuration: number;
  uploadedNarrationFile: File | null;
  uploadedNarrationName: string | null;
  uploadedNarrationDuration: number;
  uploadedMusicFile: File | null;
  uploadedMusicName: string | null;
  uploadedMusicDuration: number;
}

export const DEFAULT_VOCABULARY: VocabularyContent = {
  word: 'Eloquent',
  pronunciation: '/ˈel.ə.kwənt/',
  partOfSpeech: 'Adjective',
  meaning: 'Fluent or persuasive in speaking or writing.',
  example: 'She gave an eloquent response during the discussion.',
  synonyms: 'Articulate, expressive, fluent',
  ieltsTip: 'Useful when describing communication skills and persuasive speech.',
  hookText: 'Want to sound more articulate in IELTS?',
};

export const DEFAULT_IDIOM: IdiomContent = {
  idiom: 'Break the ice',
  meaning: 'To initiate conversation and make people feel comfortable.',
  example: 'The teacher told a joke to break the ice on the first day.',
  context: 'Social interactions and unfamiliar situations.',
  ieltsTip: 'Ideal for IELTS Speaking Part 1 and Part 2 stories about meeting people.',
  hookText: 'Looking for a natural way to start a conversation?',
};

export const DEFAULT_CONTENT_STATE: LexiContentState = {
  type: 'vocabulary',
  vocabulary: { ...DEFAULT_VOCABULARY },
  idiom: { ...DEFAULT_IDIOM },
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  narrationEnabled: true,
  narrationSource: 'ai-voice',
  aiVoiceName: 'Kore',
  voiceTonePreset: 'ielts-instructor',
  voiceVolume: 0.95,
  narrationSpeed: 1.0,

  musicEnabled: false,
  musicVolume: 0.22,
  musicFadeInSec: 1.2,
  musicFadeOutSec: 2.2,
  musicLoop: true,
};

export const EMPTY_CUSTOM_AUDIO: CustomAudioAssets = {
  recordedNarrationBlob: null,
  recordedNarrationUrl: null,
  recordedNarrationDuration: 0,
  uploadedNarrationFile: null,
  uploadedNarrationName: null,
  uploadedNarrationDuration: 0,
  uploadedMusicFile: null,
  uploadedMusicName: null,
  uploadedMusicDuration: 0,
};

export function validateContent(state: LexiContentState): ValidationErrors {
  const errors: ValidationErrors = {};
  if (state.type === 'vocabulary') {
    if (!state.vocabulary.word.trim()) {
      errors.term = 'Please enter a vocabulary word.';
    }
    if (!state.vocabulary.meaning.trim()) {
      errors.meaning = 'Please enter a clear meaning or definition.';
    }
    if (!state.vocabulary.example.trim()) {
      errors.example = 'Please enter an example sentence in context.';
    }
  } else {
    if (!state.idiom.idiom.trim()) {
      errors.term = 'Please enter an idiom or expression.';
    }
    if (!state.idiom.meaning.trim()) {
      errors.meaning = 'Please enter a clear meaning for the idiom.';
    }
    if (!state.idiom.example.trim()) {
      errors.example = 'Please enter an example sentence using the idiom.';
    }
  }
  return errors;
}

export function isContentValid(errors: ValidationErrors): boolean {
  return Object.keys(errors).length === 0;
}
