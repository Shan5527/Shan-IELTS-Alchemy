import { DEFAULT_AUDIO_SETTINGS } from '../types/content';
import type {
  CreativeDirection,
  FridayFluencyData,
  MondayMindwordsData,
  ProjectMeta,
  SeriesConfig,
  SeriesContentMap,
  StudioProject,
  StudioScene,
  ThursdayGramTherapyData,
  TuesdayTongueTwistersData,
  WednesdayWordplayData,
  WeekdayId,
} from './types';

export const WEEKDAY_ORDER: WeekdayId[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
];

export const SERIES_REGISTRY: Record<WeekdayId, SeriesConfig> = {
  monday: {
    id: 'monday',
    weekday: 'Monday',
    shortDay: 'MON',
    seriesName: 'Monday Mindwords',
    tagline: 'Replace ordinary words with precision.',
    category: 'Vocabulary Development',
    formatBadge: 'Vocab Upgrade Reel',
    description:
      'Turn everyday words like "very tired" into vivid, high-precision vocabulary with pronunciation, context, and a quick recall challenge.',
    formats: [
      'Ordinary word → Better word',
      'Basic expression → Advanced expression',
      'Weak vocabulary → More precise vocabulary',
      'Word of the day',
      'Contextual vocabulary challenge',
    ],
    defaultTone: 'editorial',
    defaultVisualStyle: 'editorial-ivory',
    palette: {
      surface: '#F5F2EA',
      surfaceAlt: '#ECE7DA',
      ink: '#202923',
      accent: '#2E5A44',
      accentSoft: 'rgba(46, 90, 68, 0.14)',
      highlight: '#D9AC62',
      darkPlate: '#202923',
    },
  },
  tuesday: {
    id: 'tuesday',
    weekday: 'Tuesday',
    shortDay: 'TUE',
    seriesName: 'Tuesday Tongue Twisters',
    tagline: 'Train tricky sounds at rising speeds.',
    category: 'Pronunciation & Speaking',
    formatBadge: 'Speed Challenge Reel',
    description:
      'Interactive consonant traps, minimal pairs, and escalating slow-to-fast speed drills that make pronunciation practice genuinely fun.',
    formats: [
      'Daily tongue twister',
      'Beginner → Advanced challenge',
      'Similar-sounding word challenge',
      'Difficult consonant combinations',
      'Speed challenge',
      'Common pronunciation mistakes',
    ],
    defaultTone: 'playful',
    defaultVisualStyle: 'warm-ochre',
    palette: {
      surface: '#F6F1E4',
      surfaceAlt: '#EFE5CF',
      ink: '#202923',
      accent: '#A96B1A',
      accentSoft: 'rgba(217, 172, 98, 0.24)',
      highlight: '#2E5A44',
      darkPlate: '#25211A',
    },
  },
  wednesday: {
    id: 'wednesday',
    weekday: 'Wednesday',
    shortDay: 'WED',
    seriesName: 'Wednesday Wordplay',
    tagline: 'Swap textbook phrasing for natural English.',
    category: 'Natural Expression',
    formatBadge: 'Natural Swap Reel',
    description:
      'Show learners why repetitive lines like "Tell me" fall flat—and reveal effortless conversational upgrades in realistic dialogues.',
    formats: [
      'Stop saying X, say Y',
      'Basic English → Natural English',
      'Repetitive expressions → Better alternatives',
      'Casual vs professional English',
      'Commonly overused words',
      'Natural conversational responses',
    ],
    defaultTone: 'conversational',
    defaultVisualStyle: 'botanical-green',
    palette: {
      surface: '#F3F5EE',
      surfaceAlt: '#E5EBE0',
      ink: '#1E2A24',
      accent: '#235A4A',
      accentSoft: 'rgba(35, 90, 74, 0.15)',
      highlight: '#C8923E',
      darkPlate: '#1B2D26',
    },
  },
  thursday: {
    id: 'thursday',
    weekday: 'Thursday',
    shortDay: 'THU',
    seriesName: 'Thursday Gram Therapy',
    tagline: 'Diagnose and fix everyday grammar slips.',
    category: 'Grammar Improvement',
    formatBadge: 'Spot-the-Mistake Reel',
    description:
      'Spot-the-mistake challenges, side-by-side incorrect vs. correct reveals, and crystal-clear rules learners remember instantly.',
    formats: [
      'Spot the mistake',
      'Incorrect vs correct sentence',
      'Common grammar traps',
      'Tense mistakes',
      'Subject-verb agreement',
      'Prepositions & articles',
    ],
    defaultTone: 'playful',
    defaultVisualStyle: 'high-contrast',
    palette: {
      surface: '#F7F3EC',
      surfaceAlt: '#EFE6DC',
      ink: '#23201E',
      accent: '#9E2A2B',
      accentSoft: 'rgba(158, 42, 43, 0.14)',
      highlight: '#2E5A44',
      darkPlate: '#221E1D',
    },
  },
  friday: {
    id: 'friday',
    weekday: 'Friday',
    shortDay: 'FRI',
    seriesName: 'Friday Fluency',
    tagline: 'Transform hesitant answers into fluent speech.',
    category: 'IELTS Speaking & Fluency',
    formatBadge: 'Speaking Upgrade Reel',
    description:
      'Real IELTS Speaking Part 1–3 prompts contrasting a basic, hesitant reply against a cohesive, natural model response with useful linkers.',
    formats: [
      'IELTS Speaking Part 1',
      'IELTS Speaking Part 2 cue card',
      'IELTS Speaking Part 3 discussion',
      'Basic vs stronger response',
      'Natural fillers & transitions',
      'Real-world speaking fluency',
    ],
    defaultTone: 'academic',
    defaultVisualStyle: 'studio-charcoal',
    palette: {
      surface: '#F4F2EC',
      surfaceAlt: '#E7E4DC',
      ink: '#1D2528',
      accent: '#2C4B5E',
      accentSoft: 'rgba(44, 75, 94, 0.15)',
      highlight: '#D9AC62',
      darkPlate: '#1B2429',
    },
  },
};

export const DEFAULT_SERIES_DATA: SeriesContentMap = {
  monday: {
    format: 'ordinary-to-better',
    ordinaryWord: 'Very tired',
    upgradedWord: 'Exhausted',
    pronunciation: '/ɪɡˈzɔː.stɪd/',
    partOfSpeech: 'Adjective',
    meaning: 'Completely drained of physical or mental energy after demanding effort.',
    exampleSentence: 'After three back-to-back lab sessions, I felt completely exhausted.',
    synonyms: 'Worn out, drained, fatigued',
    challengePrompt: 'Drop a sentence using "exhausted" about your week in the comments.',
    closingNote: 'Precision beats repetition in IELTS Speaking and Writing.',
  },
  tuesday: {
    format: 'consonant-clusters',
    focusSound: '/v/ vs /w/ consonant contrast',
    twisterText: 'Very wary visitors viewed wide white velvet vines.',
    phoneticGuide: 'V = top teeth touch bottom lip · W = round lips, no teeth',
    slowTip: 'Say it slowly first: Ve-ry · wa-ry · vi-si-tors · viewed.',
    speedLevels: '0.75× Warm-up → 1.0× Natural → 1.5× Speed Round',
    audienceChallenge: 'Try saying it three times fast—comment which word tripped you up.',
    pronunciationTip: 'Clear lip placement keeps "vine" and "wine" unmistakable to examiners.',
  },
  wednesday: {
    format: 'stop-saying-x',
    ordinaryExpression: 'Tell me',
    whyUnnatural: '"Tell me" can sound abrupt or overly direct in everyday polite chats.',
    betterExpression: 'Let me know',
    differenceNote: '"Let me know" sounds collaborative, warm, and naturally fluent.',
    conversationSpeakerA: 'Are we presenting the project slides tomorrow morning?',
    conversationSpeakerB: 'I am confirming with the mentor—I will let you know by 6 PM.',
    audienceChallenge: 'Where will you swap "tell me" for "let me know" today?',
  },
  thursday: {
    format: 'spot-the-mistake',
    grammarTopic: '-ed vs -ing Adjectives',
    incorrectSentence: 'After a three-hour lecture, I am so boring today.',
    correctSentence: 'After a three-hour lecture, I am so bored today.',
    ruleExplanation: '-ed describes how you feel; -ing describes the thing causing that feeling.',
    extraExample: 'The seminar was fascinating, so every student stayed engaged.',
    challengeSentence: 'Fix this in comments: "The exam results were really surprised."',
  },
  friday: {
    format: 'part-1',
    ieltsPrompt: 'Do you prefer studying alone or with friends?',
    weakAnswer: 'I like studying alone. Because it is quiet. With friends I talk too much.',
    upgradedAnswer:
      'It depends on the subject. For deep revision I prefer working solo so I can stay focused, though brainstorming with classmates helps when tackling tough problems.',
    usefulExpressions: 'It depends on… · For deep revision… · Brainstorming with classmates',
    fluencyImprovementNote:
      'Adds a clear structure, natural contrast ("though"), and specific reasoning instead of short fragmented clauses.',
    finalModelResponse:
      'Honestly, it depends on the task—solo study keeps me focused, while group sessions spark fresh perspectives.',
  },
};

export function getDefaultMetaForSeries(seriesId: WeekdayId): ProjectMeta {
  switch (seriesId) {
    case 'monday':
      return {
        title: 'Mindwords · Exhausted',
        topic: 'Replacing "Very tired" with "Exhausted"',
        learningObjective: 'Use precise descriptive adjectives instead of "very + basic word".',
        targetAudience: 'IELTS learners & college students',
        difficulty: 'intermediate',
        complexity: 'expressive',
        targetDurationSec: 30,
      };
    case 'tuesday':
      return {
        title: 'Tongue Twisters · V vs W',
        topic: 'Mastering /v/ and /w/ consonant clarity',
        learningObjective: 'Distinguish labiodental /v/ and rounded /w/ at natural speaking speed.',
        targetAudience: 'IELTS Speaking candidates',
        difficulty: 'intermediate',
        complexity: 'everyday',
        targetDurationSec: 30,
      };
    case 'wednesday':
      return {
        title: 'Wordplay · Let Me Know',
        topic: 'Replacing "Tell me" with "Let me know"',
        learningObjective: 'Sound warmer and more natural in daily and workplace requests.',
        targetAudience: 'Everyday English & IELTS learners',
        difficulty: 'intermediate',
        complexity: 'everyday',
        targetDurationSec: 28,
      };
    case 'thursday':
      return {
        title: 'Gram Therapy · Bored vs Boring',
        topic: 'Fixing -ed vs -ing adjective mix-ups',
        learningObjective: 'Eliminate one of the most common speaking errors in seconds.',
        targetAudience: 'College students & IELTS aspirants',
        difficulty: 'beginner',
        complexity: 'everyday',
        targetDurationSec: 29,
      };
    case 'friday':
      return {
        title: 'Fluency · Solo vs Group Study',
        topic: 'Upgrading IELTS Speaking Part 1 responses',
        learningObjective: 'Connect ideas smoothly with natural contrasts and specific examples.',
        targetAudience: 'IELTS Speaking Part 1–3 candidates',
        difficulty: 'upper-intermediate',
        complexity: 'academic-ielts',
        targetDurationSec: 34,
      };
  }
}

export function getDefaultCreativeForSeries(seriesId: WeekdayId): CreativeDirection {
  const cfg = SERIES_REGISTRY[seriesId];
  return {
    tone: cfg.defaultTone,
    visualStyle: cfg.defaultVisualStyle,
    narrationStyle:
      seriesId === 'tuesday'
        ? 'Crisp, rhythmic articulation with clear pauses'
        : seriesId === 'thursday'
          ? 'Witty, deadpan coach with clear contrast emphasis'
          : 'Warm, articulate IELTS editorial host',
    characterMode:
      seriesId === 'thursday'
        ? 'kabir-host'
        : seriesId === 'wednesday'
          ? 'dual-dialogue'
          : seriesId === 'friday'
            ? 'coach-badge'
            : 'none',
    animationStyle: seriesId === 'tuesday' ? 'snappy-pop' : 'editorial-fade',
    subtitleStyle: 'editorial-bar',
    defaultTransition: 'crossfade',
    closingCta: 'Save this reel & try the challenge in the comments.',
  };
}

export function buildMondayScenes(
  data: MondayMindwordsData,
  hookText: string,
  creative: CreativeDirection
): StudioScene[] {
  const ord = data.ordinaryWord.trim() || 'Very tired';
  const upg = data.upgradedWord.trim() || 'Exhausted';
  return [
    {
      id: 'mon-hook',
      role: 'hook',
      title: 'Opening Hook',
      shortLabel: 'Hook',
      durationSec: 4.0,
      kicker: 'MONDAY MINDWORDS · 01',
      headline: hookText,
      subtext: 'Precision vocabulary for real-world & IELTS communication.',
      highlightPhrase: ord,
      narrationText: hookText,
      subtitleText: hookText,
      visualAsset: 'editorial-paper',
      characterCue: creative.characterMode,
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'soft-chime',
    },
    {
      id: 'mon-ordinary',
      role: 'introduce',
      title: 'Ordinary Phrase',
      shortLabel: 'Basic',
      durationSec: 4.2,
      kicker: 'STOP REPEATING',
      headline: `"${ord}"`,
      subtext: 'Understandable—but overused when you want to sound articulate.',
      highlightPhrase: ord,
      narrationText: `Instead of repeating "${ord}" in every conversation or IELTS response…`,
      subtitleText: `Instead of repeating "${ord}"…`,
      visualAsset: 'contrast-split',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'mon-upgrade',
      role: 'reveal',
      title: 'Upgraded Word',
      shortLabel: 'Upgrade',
      durationSec: 4.8,
      kicker: `USE THIS INSTEAD · ${data.partOfSpeech.toUpperCase()}`,
      headline: upg,
      subtext: data.pronunciation.trim() || '',
      highlightPhrase: upg,
      secondaryText: data.synonyms.trim() ? `Also try: ${data.synonyms.trim()}` : undefined,
      narrationText: `Try "${upg}", ${data.partOfSpeech.toLowerCase()}.`,
      subtitleText: `${upg} (${data.partOfSpeech})`,
      visualAsset: 'editorial-paper',
      characterCue: 'none',
      animation: 'kinetic-slide',
      transition: creative.defaultTransition,
      sfx: 'pop-reveal',
    },
    {
      id: 'mon-meaning',
      role: 'explain',
      title: 'Meaning & Nuance',
      shortLabel: 'Meaning',
      durationSec: 5.2,
      kicker: 'WHAT IT MEANS',
      headline: data.meaning.trim(),
      subtext: data.synonyms.trim() ? `Related words: ${data.synonyms.trim()}` : '',
      highlightPhrase: upg,
      narrationText: `It means: ${data.meaning.trim()}`,
      subtitleText: data.meaning.trim(),
      visualAsset: 'editorial-paper',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'mon-example',
      role: 'example',
      title: 'Realistic Sentence',
      shortLabel: 'Example',
      durationSec: 5.8,
      kicker: 'IN REAL CONTEXT',
      headline: `"${data.exampleSentence.trim()}"`,
      subtext: 'Notice how natural and vivid the sentence feels.',
      highlightPhrase: upg,
      narrationText: `In context: ${data.exampleSentence.trim()}`,
      subtitleText: data.exampleSentence.trim(),
      visualAsset: 'editorial-paper',
      characterCue: creative.characterMode,
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'mon-challenge',
      role: 'challenge',
      title: 'Quick Challenge',
      shortLabel: 'Challenge',
      durationSec: 4.4,
      kicker: 'YOUR TURN',
      headline: data.challengePrompt.trim(),
      subtext: `${ord} → ${upg}`,
      highlightPhrase: upg,
      narrationText: data.challengePrompt.trim(),
      subtitleText: data.challengePrompt.trim(),
      visualAsset: 'contrast-split',
      characterCue: 'none',
      animation: 'snappy-pop',
      transition: creative.defaultTransition,
      sfx: 'tick-challenge',
    },
    {
      id: 'mon-closing',
      role: 'closing',
      title: 'Memorable Closing',
      shortLabel: 'Closing',
      durationSec: 4.2,
      kicker: 'MONDAY MINDWORDS TAKEAWAY',
      headline: data.closingNote.trim(),
      subtext: creative.closingCta,
      highlightPhrase: upg,
      narrationText: `${data.closingNote.trim()} ${creative.closingCta}`,
      subtitleText: data.closingNote.trim(),
      visualAsset: 'dark-spotlight',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'soft-chime',
      darkPlate: true,
    },
  ];
}

export function buildTuesdayScenes(
  data: TuesdayTongueTwistersData,
  hookText: string,
  creative: CreativeDirection
): StudioScene[] {
  return [
    {
      id: 'tue-hook',
      role: 'hook',
      title: 'Challenge Hook',
      shortLabel: 'Hook',
      durationSec: 3.8,
      kicker: 'TUESDAY TONGUE TWISTERS · 01',
      headline: hookText,
      subtext: `Focus: ${data.focusSound.trim()}`,
      highlightPhrase: data.focusSound.trim(),
      narrationText: hookText,
      subtitleText: hookText,
      visualAsset: 'phonetic-wave',
      characterCue: creative.characterMode,
      animation: 'snappy-pop',
      transition: creative.defaultTransition,
      sfx: 'tick-challenge',
    },
    {
      id: 'tue-twister',
      role: 'introduce',
      title: 'The Tongue Twister',
      shortLabel: 'Twister',
      durationSec: 5.0,
      kicker: 'READ THIS ALOUD',
      headline: `"${data.twisterText.trim()}"`,
      subtext: data.phoneticGuide.trim(),
      highlightPhrase: data.focusSound.trim(),
      narrationText: `Here is today's challenge: ${data.twisterText.trim()}`,
      subtitleText: data.twisterText.trim(),
      visualAsset: 'phonetic-wave',
      characterCue: 'none',
      animation: 'kinetic-slide',
      transition: creative.defaultTransition,
      sfx: 'pop-reveal',
    },
    {
      id: 'tue-slow',
      role: 'explain',
      title: 'Slow Demo (0.75×)',
      shortLabel: 'Slow',
      durationSec: 5.2,
      kicker: 'ROUND 1 · 0.75× SLOW CLARITY',
      headline: data.twisterText.trim(),
      subtext: data.slowTip.trim(),
      highlightPhrase: '',
      narrationText: `Start slowly and cleanly. ${data.slowTip.trim()}`,
      subtitleText: data.slowTip.trim(),
      visualAsset: 'editorial-paper',
      characterCue: 'none',
      animation: 'typewriter-reveal',
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'tue-normal',
      role: 'example',
      title: 'Natural Speed (1.0×)',
      shortLabel: 'Natural',
      durationSec: 4.8,
      kicker: 'ROUND 2 · 1.0× NATURAL PACE',
      headline: data.twisterText.trim(),
      subtext: 'Keep every consonant crisp without rushing.',
      highlightPhrase: '',
      narrationText: `Now at natural speaking speed: ${data.twisterText.trim()}`,
      subtitleText: data.twisterText.trim(),
      visualAsset: 'phonetic-wave',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'tue-speed',
      role: 'challenge',
      title: 'Speed Challenge',
      shortLabel: '1.5× Speed',
      durationSec: 5.0,
      kicker: 'ROUND 3 · AUDIENCE CHALLENGE',
      headline: data.speedLevels.trim(),
      subtext: data.audienceChallenge.trim(),
      highlightPhrase: '1.5×',
      narrationText: `${data.audienceChallenge.trim()}`,
      subtitleText: data.audienceChallenge.trim(),
      visualAsset: 'contrast-split',
      characterCue: creative.characterMode,
      animation: 'snappy-pop',
      transition: creative.defaultTransition,
      sfx: 'tick-challenge',
    },
    {
      id: 'tue-tip',
      role: 'closing',
      title: 'Pronunciation Tip',
      shortLabel: 'Tip',
      durationSec: 5.0,
      kicker: 'PRO PRONUNCIATION TIP',
      headline: data.pronunciationTip.trim(),
      subtext: creative.closingCta,
      highlightPhrase: data.focusSound.trim(),
      narrationText: `Quick tip: ${data.pronunciationTip.trim()} ${creative.closingCta}`,
      subtitleText: data.pronunciationTip.trim(),
      visualAsset: 'dark-spotlight',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'soft-chime',
      darkPlate: true,
    },
  ];
}

export function buildWednesdayScenes(
  data: WednesdayWordplayData,
  hookText: string,
  creative: CreativeDirection
): StudioScene[] {
  const ord = data.ordinaryExpression.trim() || 'Tell me';
  const better = data.betterExpression.trim() || 'Let me know';
  return [
    {
      id: 'wed-hook',
      role: 'hook',
      title: 'Expression Hook',
      shortLabel: 'Hook',
      durationSec: 4.0,
      kicker: 'WEDNESDAY WORDPLAY · 01',
      headline: hookText,
      subtext: 'Upgrade repetitive English into effortless conversation.',
      highlightPhrase: ord,
      narrationText: hookText,
      subtitleText: hookText,
      visualAsset: 'editorial-paper',
      characterCue: creative.characterMode,
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'soft-chime',
    },
    {
      id: 'wed-why',
      role: 'introduce',
      title: 'Why It Falls Flat',
      shortLabel: 'Problem',
      durationSec: 4.6,
      kicker: 'OVERUSED EXPRESSION',
      headline: `"${ord}"`,
      subtext: data.whyUnnatural.trim(),
      highlightPhrase: ord,
      narrationText: `Why swap "${ord}"? ${data.whyUnnatural.trim()}`,
      subtitleText: data.whyUnnatural.trim(),
      visualAsset: 'contrast-split',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'wed-better',
      role: 'reveal',
      title: 'Natural Upgrade',
      shortLabel: 'Upgrade',
      durationSec: 4.8,
      kicker: 'SAY THIS INSTEAD',
      headline: `"${better}"`,
      subtext: data.differenceNote.trim(),
      highlightPhrase: better,
      narrationText: `Say "${better}" instead. ${data.differenceNote.trim()}`,
      subtitleText: `Say "${better}" instead.`,
      visualAsset: 'editorial-paper',
      characterCue: 'none',
      animation: 'kinetic-slide',
      transition: creative.defaultTransition,
      sfx: 'pop-reveal',
    },
    {
      id: 'wed-dialogue',
      role: 'example',
      title: 'Real Conversation',
      shortLabel: 'Dialogue',
      durationSec: 6.2,
      kicker: 'IN REAL CONVERSATION',
      headline: `A: "${data.conversationSpeakerA.trim()}"`,
      subtext: `B: "${data.conversationSpeakerB.trim()}"`,
      highlightPhrase: better,
      narrationText: `Listen to it naturally. "${data.conversationSpeakerA.trim()}" — "${data.conversationSpeakerB.trim()}"`,
      subtitleText: `B: "${data.conversationSpeakerB.trim()}"`,
      visualAsset: 'dialogue-cards',
      characterCue: 'dual-dialogue',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'wed-challenge',
      role: 'closing',
      title: 'Audience Challenge',
      shortLabel: 'Challenge',
      durationSec: 4.8,
      kicker: 'SWAP IT TODAY',
      headline: data.audienceChallenge.trim(),
      subtext: `"${ord}" → "${better}" · ${creative.closingCta}`,
      highlightPhrase: better,
      narrationText: `${data.audienceChallenge.trim()} ${creative.closingCta}`,
      subtitleText: data.audienceChallenge.trim(),
      visualAsset: 'dark-spotlight',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'soft-chime',
      darkPlate: true,
    },
  ];
}

export function buildThursdayScenes(
  data: ThursdayGramTherapyData,
  hookText: string,
  creative: CreativeDirection
): StudioScene[] {
  return [
    {
      id: 'thu-hook',
      role: 'hook',
      title: 'Spot the Mistake',
      shortLabel: 'Spot It',
      durationSec: 4.4,
      kicker: `THURSDAY GRAM THERAPY · ${data.grammarTopic.toUpperCase()}`,
      headline: hookText,
      subtext: `Can you spot the slip? "${data.incorrectSentence.trim()}"`,
      highlightPhrase: data.grammarTopic.trim(),
      narrationText: `${hookText} Listen closely: ${data.incorrectSentence.trim()}`,
      subtitleText: data.incorrectSentence.trim(),
      visualAsset: 'grammar-diagnosis',
      characterCue: creative.characterMode,
      animation: 'snappy-pop',
      transition: creative.defaultTransition,
      sfx: 'buzzer-mistake',
    },
    {
      id: 'thu-pause',
      role: 'introduce',
      title: 'Identify the Problem',
      shortLabel: 'Find It',
      durationSec: 4.2,
      kicker: 'INCORRECT SENTENCE',
      headline: `"${data.incorrectSentence.trim()}"`,
      subtext: 'Take 3 seconds—what changes the meaning here?',
      highlightPhrase: '',
      narrationText: 'Take three seconds. Why does this sentence sound wrong to a listener?',
      subtitleText: 'Can you spot the grammar trap?',
      visualAsset: 'grammar-diagnosis',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'tick-challenge',
    },
    {
      id: 'thu-reveal',
      role: 'reveal',
      title: 'The Correction',
      shortLabel: 'Fix',
      durationSec: 5.0,
      kicker: 'GRAM THERAPY FIX',
      headline: `"${data.correctSentence.trim()}"`,
      subtext: `Avoid: "${data.incorrectSentence.trim()}"`,
      highlightPhrase: '',
      narrationText: `Here is the clean fix: ${data.correctSentence.trim()}`,
      subtitleText: data.correctSentence.trim(),
      visualAsset: 'contrast-split',
      characterCue: creative.characterMode,
      animation: 'kinetic-slide',
      transition: creative.defaultTransition,
      sfx: 'pop-reveal',
    },
    {
      id: 'thu-rule',
      role: 'explain',
      title: 'Why It Happens',
      shortLabel: 'Rule',
      durationSec: 5.4,
      kicker: `THE RULE · ${data.grammarTopic.toUpperCase()}`,
      headline: data.ruleExplanation.trim(),
      subtext: 'Short, practical, and easy to check before speaking.',
      highlightPhrase: data.grammarTopic.trim(),
      narrationText: `Here is why: ${data.ruleExplanation.trim()}`,
      subtitleText: data.ruleExplanation.trim(),
      visualAsset: 'editorial-paper',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'thu-example',
      role: 'example',
      title: 'Practical Example',
      shortLabel: 'Example',
      durationSec: 5.0,
      kicker: 'ANOTHER EXAMPLE',
      headline: `"${data.extraExample.trim()}"`,
      subtext: 'Clean, clear, and completely natural.',
      highlightPhrase: '',
      narrationText: `Another practical example: ${data.extraExample.trim()}`,
      subtitleText: data.extraExample.trim(),
      visualAsset: 'editorial-paper',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'thu-challenge',
      role: 'closing',
      title: 'Quick Challenge',
      shortLabel: 'Challenge',
      durationSec: 5.0,
      kicker: 'TEST YOURSELF IN COMMENTS',
      headline: data.challengeSentence.trim(),
      subtext: creative.closingCta,
      highlightPhrase: '',
      narrationText: `${data.challengeSentence.trim()} ${creative.closingCta}`,
      subtitleText: data.challengeSentence.trim(),
      visualAsset: 'dark-spotlight',
      characterCue: creative.characterMode,
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'soft-chime',
      darkPlate: true,
    },
  ];
}

export function buildFridayScenes(
  data: FridayFluencyData,
  hookText: string,
  creative: CreativeDirection
): StudioScene[] {
  return [
    {
      id: 'fri-hook',
      role: 'hook',
      title: 'Speaking Hook',
      shortLabel: 'Hook',
      durationSec: 4.0,
      kicker: 'FRIDAY FLUENCY · IELTS SPEAKING',
      headline: hookText,
      subtext: 'Build natural, coherent spoken answers without memorizing scripts.',
      highlightPhrase: '',
      narrationText: hookText,
      subtitleText: hookText,
      visualAsset: 'fluency-stage',
      characterCue: creative.characterMode,
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'soft-chime',
    },
    {
      id: 'fri-prompt',
      role: 'introduce',
      title: 'IELTS Prompt',
      shortLabel: 'Prompt',
      durationSec: 4.4,
      kicker: 'SPEAKING QUESTION',
      headline: `"${data.ieltsPrompt.trim()}"`,
      subtext: 'How would you answer this smoothly in 20 seconds?',
      highlightPhrase: '',
      narrationText: `Today's speaking prompt: ${data.ieltsPrompt.trim()}`,
      subtitleText: data.ieltsPrompt.trim(),
      visualAsset: 'fluency-stage',
      characterCue: 'none',
      animation: 'kinetic-slide',
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'fri-weak',
      role: 'introduce',
      title: 'Basic Response',
      shortLabel: 'Basic',
      durationSec: 5.0,
      kicker: 'TYPICAL SHORT ANSWER',
      headline: `"${data.weakAnswer.trim()}"`,
      subtext: 'Grammatically okay, yet choppy and underdeveloped.',
      highlightPhrase: '',
      narrationText: `A typical short answer sounds like this: ${data.weakAnswer.trim()}`,
      subtitleText: data.weakAnswer.trim(),
      visualAsset: 'contrast-split',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'fri-upgrade',
      role: 'reveal',
      title: 'Upgraded Answer',
      shortLabel: 'Upgrade',
      durationSec: 6.4,
      kicker: 'COHERENT FLUENCY UPGRADE',
      headline: `"${data.upgradedAnswer.trim()}"`,
      subtext: 'Natural pacing, clear structure, and balanced nuance.',
      highlightPhrase: data.usefulExpressions.split('·')[0]?.trim() || '',
      narrationText: `Now hear the upgraded version: ${data.upgradedAnswer.trim()}`,
      subtitleText: data.upgradedAnswer.trim(),
      visualAsset: 'editorial-paper',
      characterCue: creative.characterMode,
      animation: 'kinetic-slide',
      transition: creative.defaultTransition,
      sfx: 'pop-reveal',
    },
    {
      id: 'fri-expressions',
      role: 'explain',
      title: 'Useful Expressions',
      shortLabel: 'Phrases',
      durationSec: 5.2,
      kicker: 'KEY TRANSITIONS & WHY IT WORKS',
      headline: data.usefulExpressions.trim(),
      subtext: data.fluencyImprovementNote.trim(),
      highlightPhrase: '',
      narrationText: `Notice the transitions: ${data.usefulExpressions.trim()}. ${data.fluencyImprovementNote.trim()}`,
      subtitleText: data.fluencyImprovementNote.trim(),
      visualAsset: 'fluency-stage',
      characterCue: 'none',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'none',
    },
    {
      id: 'fri-model',
      role: 'closing',
      title: 'Final Model Line',
      shortLabel: 'Model',
      durationSec: 5.4,
      kicker: 'MODEL TAKEAWAY',
      headline: `"${data.finalModelResponse.trim()}"`,
      subtext: creative.closingCta,
      highlightPhrase: '',
      narrationText: `Try answering the prompt aloud right now. ${data.finalModelResponse.trim()} ${creative.closingCta}`,
      subtitleText: data.finalModelResponse.trim(),
      visualAsset: 'dark-spotlight',
      characterCue: 'coach-badge',
      animation: creative.animationStyle,
      transition: creative.defaultTransition,
      sfx: 'soft-chime',
      darkPlate: true,
    },
  ];
}

export function buildScenesForSeries(
  seriesId: WeekdayId,
  seriesData: SeriesContentMap,
  hookText: string,
  creative: CreativeDirection
): StudioScene[] {
  switch (seriesId) {
    case 'monday':
      return buildMondayScenes(seriesData.monday, hookText, creative);
    case 'tuesday':
      return buildTuesdayScenes(seriesData.tuesday, hookText, creative);
    case 'wednesday':
      return buildWednesdayScenes(seriesData.wednesday, hookText, creative);
    case 'thursday':
      return buildThursdayScenes(seriesData.thursday, hookText, creative);
    case 'friday':
      return buildFridayScenes(seriesData.friday, hookText, creative);
  }
}

export function getDefaultHookForSeries(seriesId: WeekdayId): string {
  switch (seriesId) {
    case 'monday':
      return 'Still saying "very tired" in your IELTS answers?';
    case 'tuesday':
      return 'Can you say this 3× without mixing up V and W?';
    case 'wednesday':
      return 'Stop starting polite requests with "Tell me."';
    case 'thursday':
      return 'One two-letter slip can make you call yourself boring.';
    case 'friday':
      return 'How do you expand a 5-second IELTS answer naturally?';
  }
}

export function createInitialStudioProject(seriesId: WeekdayId = 'monday'): StudioProject {
  const meta = getDefaultMetaForSeries(seriesId);
  const creative = getDefaultCreativeForSeries(seriesId);
  const seriesData: SeriesContentMap = {
    monday: { ...DEFAULT_SERIES_DATA.monday },
    tuesday: { ...DEFAULT_SERIES_DATA.tuesday },
    wednesday: { ...DEFAULT_SERIES_DATA.wednesday },
    thursday: { ...DEFAULT_SERIES_DATA.thursday },
    friday: { ...DEFAULT_SERIES_DATA.friday },
  };
  const initialHookText = getDefaultHookForSeries(seriesId);
  const initialHookId = `hook-${seriesId}-0`;

  return {
    id: `proj-${seriesId}-${Date.now()}`,
    seriesId,
    meta,
    creative,
    seriesData,
    hooks: {
      selectedStyle:
        seriesId === 'tuesday'
          ? 'challenge'
          : seriesId === 'thursday'
            ? 'common-mistake'
            : seriesId === 'wednesday'
              ? 'before-after'
              : 'curiosity',
      selectedHookId: initialHookId,
      selectedHookText: initialHookText,
      options: [
        {
          id: initialHookId,
          style: 'curiosity',
          text: initialHookText,
        },
      ],
      savedHooks: [],
      generationCount: 0,
    },
    scenes: buildScenesForSeries(seriesId, seriesData, initialHookText, creative),
    audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
    updatedAt: Date.now(),
  };
}
