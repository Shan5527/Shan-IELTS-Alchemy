import type {
  HookOption,
  HookStyle,
  SeriesContentMap,
  WeekdayId,
} from '../weekdaySeries/types';

export interface HookStyleMeta {
  id: HookStyle;
  label: string;
  description: string;
}

export const HOOK_STYLES: HookStyleMeta[] = [
  { id: 'curiosity', label: 'Curiosity', description: 'Open an information gap viewers want closed.' },
  { id: 'unexpected', label: 'Unexpected', description: 'Pattern-interrupt statement that grabs attention.' },
  { id: 'relatable', label: 'Relatable', description: 'Mirrors real campus or IELTS exam moments.' },
  { id: 'challenge', label: 'Challenge', description: 'Direct 3-second test viewers attempt aloud.' },
  { id: 'humour', label: 'Humour', description: 'Light, witty self-aware observation.' },
  { id: 'common-mistake', label: 'Common Mistake', description: 'Calls out a subtle trap most learners miss.' },
  { id: 'direct-question', label: 'Direct Question', description: 'Invites an instant mental answer.' },
  { id: 'before-after', label: 'Before & After', description: 'Contrasts flat phrasing against a crisp upgrade.' },
  { id: 'controversial', label: 'Bold Take', description: 'Educational myth-buster that sparks comments.' },
];

interface SeriesContextTokens {
  primary: string;
  secondary: string;
  topic: string;
}

function extractContext(seriesId: WeekdayId, data: SeriesContentMap): SeriesContextTokens {
  switch (seriesId) {
    case 'monday':
      return {
        primary: data.monday.ordinaryWord.trim() || 'very tired',
        secondary: data.monday.upgradedWord.trim() || 'exhausted',
        topic: data.monday.partOfSpeech || 'vocabulary',
      };
    case 'tuesday':
      return {
        primary: data.tuesday.focusSound.trim() || 'V and W sounds',
        secondary: data.tuesday.twisterText.trim().split(/\s+/).slice(0, 5).join(' ') || 'this tongue twister',
        topic: 'pronunciation',
      };
    case 'wednesday':
      return {
        primary: data.wednesday.ordinaryExpression.trim() || 'Tell me',
        secondary: data.wednesday.betterExpression.trim() || 'Let me know',
        topic: 'natural English',
      };
    case 'thursday':
      return {
        primary: data.thursday.incorrectSentence.trim() || 'I am so boring today.',
        secondary: data.thursday.grammarTopic.trim() || 'this grammar rule',
        topic: data.thursday.grammarTopic.trim() || 'English grammar',
      };
    case 'friday':
      return {
        primary: data.friday.ieltsPrompt.trim() || 'this IELTS speaking prompt',
        secondary: data.friday.usefulExpressions.split('·')[0]?.trim() || 'natural transitions',
        topic: 'IELTS Speaking',
      };
  }
}

function buildTemplatesForStyle(
  seriesId: WeekdayId,
  style: HookStyle,
  ctx: SeriesContextTokens
): string[] {
  const { primary, secondary, topic } = ctx;

  if (seriesId === 'monday') {
    const map: Record<HookStyle, string[]> = {
      curiosity: [
        `There is a sharper one-word upgrade for "${primary}"—do you use it?`,
        `One word replaces "${primary}" and instantly elevates your IELTS answer.`,
        `Why fluent speakers skip "${primary}" when they really mean "${secondary}".`,
      ],
      unexpected: [
        `Delete "${primary}" from your speaking notes right now.`,
        `Stop stacking "very" in front of adjectives—use "${secondary}" instead.`,
        `"${primary}" is costing your sentences real emotional punch.`,
      ],
      relatable: [
        `Every time you rush an IELTS answer, "${primary}" slips out first.`,
        `We all default to "${primary}" under exam pressure—here is a cleaner swap.`,
        `After a 9-to-5 college day, "${primary}" barely covers how you feel.`,
      ],
      challenge: [
        `Quick check: can you replace "${primary}" in 3 seconds without pausing?`,
        `Try describing your week using "${secondary}" instead of "${primary}".`,
        `Beat the habit: swap "${primary}" for a single precise adjective now.`,
      ],
      humour: [
        `"Very" is working overtime in your vocabulary—give it a day off with "${secondary}".`,
        `Your examiner has heard "${primary}" forty times before lunch today.`,
        `Using "${primary}" again? Even the word "very" looks ${secondary.toLowerCase()}.`,
      ],
      'common-mistake': [
        `Relying on "${primary}" makes strong IELTS ideas sound overly basic.`,
        `Most learners know "${secondary}" passively—yet still say "${primary}" aloud.`,
        `A subtle vocabulary ceiling: repeating "${primary}" instead of "${secondary}".`,
      ],
      'direct-question': [
        `Still saying "${primary}" when you could say "${secondary}"?`,
        `What is a more vivid way to say "${primary}" in IELTS Speaking?`,
        `Would you say "${primary}" or "${secondary}" in a formal interview?`,
      ],
      'before-after': [
        `Before: "${primary}." After: "${secondary}." Hear the difference.`,
        `Basic: "${primary}" → Precise: "${secondary}" in 25 seconds.`,
        `From "${primary}" to "${secondary}": one tiny shift, huge clarity.`,
      ],
      controversial: [
        `Memorizing rare obscure words hurts IELTS—mastering "${secondary}" actually helps.`,
        `You don't need 500 fancy words; replacing "${primary}" matters more.`,
        `Simple precision like "${secondary}" beats forced jargon every single time.`,
      ],
    };
    return map[style];
  }

  if (seriesId === 'tuesday') {
    const map: Record<HookStyle, string[]> = {
      curiosity: [
        `Why does ${primary} trip up even confident English speakers?`,
        `Listen to what happens when you speed up ${primary} to 1.5×.`,
        `One tiny lip movement fixes ${primary} almost immediately.`,
      ],
      unexpected: [
        `Your tongue is about to freeze on word number four.`,
        `Reading this silently is easy—saying it aloud is a whole different test.`,
        `Most fluent speakers stumble on the second repetition of this line.`,
      ],
      relatable: [
        `Speaking fast in IELTS Part 2? ${primary} is where words start blending.`,
        `Ever know the right word in your head, then trip over saying it aloud?`,
        `College presentations get tricky fast when ${primary} shows up twice.`,
      ],
      challenge: [
        `Try saying "${secondary}…" three times fast without pausing.`,
        `3-speed pronunciation challenge: can you clear 1.5× on ${primary}?`,
        `Read this line out loud right now—no second takes allowed.`,
      ],
      humour: [
        `Warning: attempting this ${primary} drill in public may attract curious stares.`,
        `If your tongue just tied itself in a knot, welcome to Tuesday.`,
        `Zero judgment—even our studio team needed three takes for this one.`,
      ],
      'common-mistake': [
        `Blurring ${primary} can accidentally turn one English word into another.`,
        `Speed isn't clarity—here is the ${primary} slip most speakers miss.`,
        `Stop rushing past ${primary}; hear the exact contrast first.`,
      ],
      'direct-question': [
        `Can you keep ${primary} crisp at full speaking speed?`,
        `Which speed breaks your clarity first: 0.75×, 1.0×, or 1.5×?`,
        `Ready to test your ${primary} control in 25 seconds?`,
      ],
      'before-after': [
        `0.75× slow clarity → 1.5× speed round: train ${primary} step by step.`,
        `Mumbled vs. crisp: hear how lip placement transforms ${primary}.`,
        `Slow breakdown first, natural pace second—master ${primary} today.`,
      ],
      controversial: [
        `You don't need a foreign accent for strong IELTS pronunciation—just clear ${primary}.`,
        `Speaking faster never equals higher fluency if ${primary} loses clarity.`,
        `Thirty seconds of tongue twisters beats hours of silent reading for speaking.`,
      ],
    };
    return map[style];
  }

  if (seriesId === 'wednesday') {
    const map: Record<HookStyle, string[]> = {
      curiosity: [
        `Why does "${primary}" sound slightly stiff—and what do fluent speakers say instead?`,
        `One polite swap for "${primary}" makes everyday English sound effortless.`,
        `Notice how "${secondary}" instantly softens the tone of "${primary}".`,
      ],
      unexpected: [
        `Stop saying "${primary}" when you actually want a warm reply.`,
        `"${primary}" is grammatically fine—yet native conversations rarely stop there.`,
        `Switch "${primary}" to "${secondary}" and watch your tone transform.`,
      ],
      relatable: [
        `Texting a project teammate "${primary}"? Try "${secondary}" instead.`,
        `In college group chats and interviews, "${primary}" can sound a bit abrupt.`,
        `You learned "${primary}" in school—here is what fluent speakers actually use.`,
      ],
      challenge: [
        `Challenge: replace "${primary}" with "${secondary}" in one message today.`,
        `Quick upgrade test: how would you soften "${primary}" politely?`,
        `Catch yourself saying "${primary}" today and swap in "${secondary}".`,
      ],
      humour: [
        `Saying "${primary}" in an email feels like a surprise interrogation—try "${secondary}".`,
        `Your teammates will reply twice as fast when "${primary}" becomes "${secondary}".`,
        `Textbook English says "${primary}"; real humans say "${secondary}".`,
      ],
      'common-mistake': [
        `Translating "${primary}" word-for-word can sound unintentionally blunt.`,
        `Overusing "${primary}" makes otherwise fluent conversations feel robotic.`,
        `The tone trap hiding inside "${primary}"—and the 3-word fix.`,
      ],
      'direct-question': [
        `Which sounds warmer to you: "${primary}" or "${secondary}"?`,
        `Still opening requests with "${primary}"?`,
        `Want your everyday English to sound less textbook and more natural?`,
      ],
      'before-after': [
        `Stop saying "${primary}." Start saying "${secondary}."`,
        `Textbook: "${primary}" → Natural: "${secondary}" in real conversation.`,
        `Before & after: hearing "${primary}" vs. "${secondary}" side by side.`,
      ],
      controversial: [
        `Correct grammar alone won't sound natural if you repeat "${primary}" everywhere.`,
        `Tone matters just as much as vocabulary—"${secondary}" proves why.`,
        `Natural English isn't harder words; it is smarter swaps like "${secondary}".`,
      ],
    };
    return map[style];
  }

  if (seriesId === 'thursday') {
    const map: Record<HookStyle, string[]> = {
      curiosity: [
        `Spot the tiny ${topic} slip hiding inside this everyday sentence.`,
        `Why does one small mistake in ${topic} flip the entire meaning?`,
        `Look closely—there is a classic ${topic} trap in line one.`,
      ],
      unexpected: [
        `This sentence looks harmless—until a listener takes it literally.`,
        `One tiny ${topic} error can accidentally insult yourself in conversation.`,
        `Even strong speakers fall into this ${topic} trap when speaking fast.`,
      ],
      relatable: [
        `Ever say something confidently in class, then freeze two seconds later?`,
        `Almost every student has slipped on ${topic} during a presentation or mock interview.`,
        `Real campus conversation, real ${topic} slip—fixed in 30 seconds.`,
      ],
      challenge: [
        `3-second grammar check: can you spot the error before the reveal?`,
        `Pause and fix this ${topic} sentence before the timer hits zero.`,
        `Spot the mistake—most people miss it on the first read.`,
      ],
      humour: [
        `Welcome to Gram Therapy: today's patient is ${topic}.`,
        `One tiny suffix is all it takes to turn coffee plans awkward.`,
        `Confidently incorrect? Let's put ${topic} on the therapy couch.`,
      ],
      'common-mistake': [
        `Don't let this super common ${topic} mistake sneak into IELTS Speaking.`,
        `One of the top ${topic} slips we hear every week—and the 1-line fix.`,
        `Why this ${topic} habit happens, and how to break it permanently.`,
      ],
      'direct-question': [
        `Can you hear what is wrong with this sentence right away?`,
        `Would you catch this ${topic} slip in a live IELTS interview?`,
        `Is this sentence actually right—or a classic ${topic} trap?`,
      ],
      'before-after': [
        `Incorrect vs. Correct: untangling ${topic} in under 30 seconds.`,
        `One quick edit turns this awkward ${topic} line into crisp English.`,
        `Hear the mistake, learn the rule, fix ${topic} for good.`,
      ],
      controversial: [
        `Memorizing 20-page grammar charts won't fix ${topic}—spotting real slips will.`,
        `Grammar rules only stick when you hear what goes wrong in real speech.`,
        `Short, memorable rules beat textbook terminology every time.`,
      ],
    };
    return map[style];
  }

  // Friday Fluency
  const map: Record<HookStyle, string[]> = {
    curiosity: [
      `How do fluent speakers stretch a 4-second IELTS reply into a smooth answer?`,
      `Watch how one simple linker like "${secondary}" unlocks this IELTS question.`,
      `What separates a choppy IELTS reply from a genuinely cohesive answer?`,
    ],
    unexpected: [
      `Giving a short, rushed IELTS answer actually makes speaking feel harder.`,
      `Stop memorizing robotic scripts—use "${secondary}" to think aloud naturally.`,
      `You don't need fancy idioms to sound fluent on "${primary}".`,
    ],
    relatable: [
      `When the examiner asks "${primary}", does your mind go blank after one sentence?`,
      `Most candidates freeze after "Yes, I like it"—here is how to keep flowing.`,
      `Sounding natural in IELTS Speaking starts with structuring everyday opinions.`,
    ],
    challenge: [
      `Try answering "${primary}" aloud for 15 seconds—then compare with our upgrade.`,
      `Pause and test your answer to "${primary}" before watching the model.`,
      `Can you link two contrasting ideas smoothly on "${primary}"?`,
    ],
    humour: [
      `"Yes, because it is good." Let's rescue that IELTS answer right now.`,
      `Silence after five seconds is awkward—"${secondary}" buys you graceful thinking time.`,
      `Your IELTS examiner is begging for more than a three-word reply.`,
    ],
    'common-mistake': [
      `The biggest IELTS Speaking habit: stopping right after a single short clause.`,
      `Avoid choppy one-liners on "${primary}" by adding contrast and a concrete reason.`,
      `Why short disconnected answers hold back fluency—and how to connect them.`,
    ],
    'direct-question': [
      `How would you answer "${primary}" without sounding rehearsed?`,
      `Want to hear a basic reply upgraded into natural, coherent speech?`,
      `Ready to level up your speaking flow on "${primary}"?`,
    ],
    'before-after': [
      `Basic reply vs. Coherent upgrade: hear the fluency shift side by side.`,
      `Before: choppy fragments. After: natural flow with "${secondary}".`,
      `Watch one ordinary IELTS answer gain clarity, rhythm, and nuance.`,
    ],
    controversial: [
      `Fluency isn't speaking fast—it is connecting ideas calmly with phrases like "${secondary}".`,
      `Memorized IELTS answers backfire; flexible structures always sound stronger.`,
      `Natural transitions beat rare vocabulary in IELTS Speaking every day.`,
    ],
  };
  return map[style];
}

/**
 * Generates multiple distinct, context-aware hook alternatives for the chosen
 * weekday series and hook style, cycling variants so regeneration avoids repeats.
 */
export function generateHookAlternatives(
  seriesId: WeekdayId,
  seriesData: SeriesContentMap,
  primaryStyle: HookStyle,
  generationSeed = 0,
  existingTexts: string[] = []
): HookOption[] {
  const ctx = extractContext(seriesId, seriesData);
  const existingSet = new Set(existingTexts.map((t) => t.trim().toLowerCase()));

  // Pick 2 variants of the chosen primary style + 3 complementary styles for rich variety
  const allStyles = HOOK_STYLES.map((s) => s.id);
  const primaryIdx = Math.max(0, allStyles.indexOf(primaryStyle));
  const complementaryStyles: HookStyle[] = [
    allStyles[(primaryIdx + 1 + (generationSeed % 3)) % allStyles.length],
    allStyles[(primaryIdx + 3 + (generationSeed % 4)) % allStyles.length],
    allStyles[(primaryIdx + 5 + (generationSeed % 3)) % allStyles.length],
  ];

  const results: HookOption[] = [];
  const used = new Set<string>();

  const pickFrom = (style: HookStyle, count: number) => {
    const candidates = buildTemplatesForStyle(seriesId, style, ctx);
    // Rotate starting index by generationSeed to avoid repeating previous hooks
    const rotated = candidates.map(
      (_, i) => candidates[(i + generationSeed) % candidates.length]
    );
    // Prefer candidates not already shown in previous generation
    const prioritized = [
      ...rotated.filter((t) => !existingSet.has(t.trim().toLowerCase())),
      ...rotated.filter((t) => existingSet.has(t.trim().toLowerCase())),
    ];

    let added = 0;
    for (const text of prioritized) {
      const norm = text.trim().toLowerCase();
      if (used.has(norm)) continue;
      used.add(norm);
      results.push({
        id: `hook-${seriesId}-${style}-${generationSeed}-${results.length}`,
        style,
        text,
      });
      added++;
      if (added >= count) break;
    }
  };

  pickFrom(primaryStyle, 2);
  for (const st of complementaryStyles) {
    pickFrom(st, 1);
  }

  return results;
}
