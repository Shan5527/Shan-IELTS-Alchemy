import { AlertCircle } from 'lucide-react';
import type {
  ContentType,
  IdiomContent,
  LexiContentState,
  PartOfSpeech,
  ValidationErrors,
  VocabularyContent,
} from '../types/content';

interface ContentFormProps {
  content: LexiContentState;
  errors: ValidationErrors;
  showValidation: boolean;
  disabled?: boolean;
  onChangeType: (type: ContentType) => void;
  onChangeVocabulary: (patch: Partial<VocabularyContent>) => void;
  onChangeIdiom: (patch: Partial<IdiomContent>) => void;
}

const PARTS_OF_SPEECH: PartOfSpeech[] = [
  'Adjective',
  'Verb',
  'Noun',
  'Adverb',
  'Phrase',
];

const inputClass =
  'w-full border border-[#202923]/18 bg-white px-3.5 py-2.5 text-[15px] text-[#202923] placeholder:text-[#899889]/80 transition-colors focus:border-[#2E5A44] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2E5A44]/25 disabled:bg-[#EBE6D9]/50 disabled:cursor-not-allowed';

const errorInputClass =
  'w-full border border-[#9E2A2B] bg-white px-3.5 py-2.5 text-[15px] text-[#202923] placeholder:text-[#899889]/80 transition-colors focus:border-[#9E2A2B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9E2A2B]/20';

const labelClass =
  'block text-xs font-medium tracking-[0.06em] text-[#202923]/80 mb-1.5';

export function ContentForm({
  content,
  errors,
  showValidation,
  disabled = false,
  onChangeType,
  onChangeVocabulary,
  onChangeIdiom,
}: ContentFormProps) {
  const isVocab = content.type === 'vocabulary';

  return (
    <section aria-labelledby="content-editor-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#202923]/12 pb-4">
        <div>
          <p
            className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#2E5A44]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            01. Lesson Content
          </p>
          <h2
            id="content-editor-heading"
            className="mt-1 text-2xl font-semibold tracking-tight text-[#202923]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isVocab ? 'Vocabulary Entry' : 'Idiom Entry'}
          </h2>
        </div>

        {/* Content Type Segmented Control */}
        <div
          role="tablist"
          aria-label="Content type"
          className="inline-flex border border-[#202923]/20 bg-[#EBE6D9]/70 p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isVocab}
            disabled={disabled}
            onClick={() => onChangeType('vocabulary')}
            className={`px-4 py-1.5 text-xs font-medium tracking-wide transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
              isVocab
                ? 'bg-[#202923] text-[#F5F2EA]'
                : 'text-[#202923]/75 hover:text-[#202923]'
            }`}
          >
            Vocabulary
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isVocab}
            disabled={disabled}
            onClick={() => onChangeType('idiom')}
            className={`px-4 py-1.5 text-xs font-medium tracking-wide transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44] ${
              !isVocab
                ? 'bg-[#202923] text-[#F5F2EA]'
                : 'text-[#202923]/75 hover:text-[#202923]'
            }`}
          >
            Idiom
          </button>
        </div>
      </div>

      {isVocab ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label htmlFor="vocab-word" className={labelClass}>
                Word <span className="text-[#9E2A2B]">*</span>
              </label>
              <input
                id="vocab-word"
                type="text"
                value={content.vocabulary.word}
                disabled={disabled}
                onChange={(e) => onChangeVocabulary({ word: e.target.value })}
                placeholder="e.g. Eloquent"
                aria-invalid={showValidation && Boolean(errors.term)}
                className={
                  showValidation && errors.term ? errorInputClass : inputClass
                }
              />
              {showValidation && errors.term && (
                <p
                  role="alert"
                  className="mt-1.5 flex items-center gap-1.5 text-xs text-[#9E2A2B]"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.term}</span>
                </p>
              )}
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="vocab-pronunciation" className={labelClass}>
                Pronunciation <span className="text-[#899889] font-normal">(optional)</span>
              </label>
              <input
                id="vocab-pronunciation"
                type="text"
                value={content.vocabulary.pronunciation}
                disabled={disabled}
                onChange={(e) =>
                  onChangeVocabulary({ pronunciation: e.target.value })
                }
                placeholder="/ˈel.ə.kwənt/"
                className={`${inputClass} font-mono text-sm`}
                style={{ fontFamily: 'var(--font-mono)' }}
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="vocab-pos" className={labelClass}>
                Part of speech
              </label>
              <select
                id="vocab-pos"
                value={content.vocabulary.partOfSpeech}
                disabled={disabled}
                onChange={(e) =>
                  onChangeVocabulary({
                    partOfSpeech: e.target.value as PartOfSpeech,
                  })
                }
                className={inputClass}
              >
                {PARTS_OF_SPEECH.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="vocab-meaning" className={labelClass}>
              Meaning <span className="text-[#9E2A2B]">*</span>
            </label>
            <textarea
              id="vocab-meaning"
              rows={2}
              value={content.vocabulary.meaning}
              disabled={disabled}
              onChange={(e) => onChangeVocabulary({ meaning: e.target.value })}
              placeholder="Fluent or persuasive in speaking or writing."
              aria-invalid={showValidation && Boolean(errors.meaning)}
              className={
                showValidation && errors.meaning ? errorInputClass : inputClass
              }
            />
            {showValidation && errors.meaning && (
              <p
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-[#9E2A2B]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.meaning}</span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="vocab-example" className={labelClass}>
              Example sentence <span className="text-[#9E2A2B]">*</span>
            </label>
            <textarea
              id="vocab-example"
              rows={2}
              value={content.vocabulary.example}
              disabled={disabled}
              onChange={(e) => onChangeVocabulary({ example: e.target.value })}
              placeholder="She gave an eloquent response during the discussion."
              aria-invalid={showValidation && Boolean(errors.example)}
              className={
                showValidation && errors.example ? errorInputClass : inputClass
              }
            />
            {showValidation && errors.example && (
              <p
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-[#9E2A2B]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.example}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vocab-synonyms" className={labelClass}>
                Synonyms <span className="text-[#899889] font-normal">(optional, comma-separated)</span>
              </label>
              <input
                id="vocab-synonyms"
                type="text"
                value={content.vocabulary.synonyms}
                disabled={disabled}
                onChange={(e) => onChangeVocabulary({ synonyms: e.target.value })}
                placeholder="Articulate, expressive, fluent"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="vocab-hook" className={labelClass}>
                Opening hook <span className="text-[#899889] font-normal">(Scene 01)</span>
              </label>
              <input
                id="vocab-hook"
                type="text"
                value={content.vocabulary.hookText}
                disabled={disabled}
                onChange={(e) => onChangeVocabulary({ hookText: e.target.value })}
                placeholder="Want to sound more articulate in IELTS?"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="vocab-tip" className={labelClass}>
              IELTS usage tip <span className="text-[#899889] font-normal">(optional)</span>
            </label>
            <textarea
              id="vocab-tip"
              rows={2}
              value={content.vocabulary.ieltsTip}
              disabled={disabled}
              onChange={(e) => onChangeVocabulary({ ieltsTip: e.target.value })}
              placeholder="Useful when describing communication skills and persuasive speech."
              className={inputClass}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <label htmlFor="idiom-expression" className={labelClass}>
                Idiom / expression <span className="text-[#9E2A2B]">*</span>
              </label>
              <input
                id="idiom-expression"
                type="text"
                value={content.idiom.idiom}
                disabled={disabled}
                onChange={(e) => onChangeIdiom({ idiom: e.target.value })}
                placeholder="e.g. Break the ice"
                aria-invalid={showValidation && Boolean(errors.term)}
                className={
                  showValidation && errors.term ? errorInputClass : inputClass
                }
              />
              {showValidation && errors.term && (
                <p
                  role="alert"
                  className="mt-1.5 flex items-center gap-1.5 text-xs text-[#9E2A2B]"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.term}</span>
                </p>
              )}
            </div>

            <div className="sm:col-span-5">
              <label htmlFor="idiom-hook" className={labelClass}>
                Opening hook <span className="text-[#899889] font-normal">(Scene 01)</span>
              </label>
              <input
                id="idiom-hook"
                type="text"
                value={content.idiom.hookText}
                disabled={disabled}
                onChange={(e) => onChangeIdiom({ hookText: e.target.value })}
                placeholder="Looking for a natural way to start a conversation?"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="idiom-meaning" className={labelClass}>
              Meaning <span className="text-[#9E2A2B]">*</span>
            </label>
            <textarea
              id="idiom-meaning"
              rows={2}
              value={content.idiom.meaning}
              disabled={disabled}
              onChange={(e) => onChangeIdiom({ meaning: e.target.value })}
              placeholder="To initiate conversation and make people feel comfortable."
              aria-invalid={showValidation && Boolean(errors.meaning)}
              className={
                showValidation && errors.meaning ? errorInputClass : inputClass
              }
            />
            {showValidation && errors.meaning && (
              <p
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-[#9E2A2B]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.meaning}</span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="idiom-example" className={labelClass}>
              Example sentence <span className="text-[#9E2A2B]">*</span>
            </label>
            <textarea
              id="idiom-example"
              rows={2}
              value={content.idiom.example}
              disabled={disabled}
              onChange={(e) => onChangeIdiom({ example: e.target.value })}
              placeholder="The teacher told a joke to break the ice on the first day."
              aria-invalid={showValidation && Boolean(errors.example)}
              className={
                showValidation && errors.example ? errorInputClass : inputClass
              }
            />
            {showValidation && errors.example && (
              <p
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-[#9E2A2B]"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.example}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="idiom-context" className={labelClass}>
                Context <span className="text-[#899889] font-normal">(optional)</span>
              </label>
              <input
                id="idiom-context"
                type="text"
                value={content.idiom.context}
                disabled={disabled}
                onChange={(e) => onChangeIdiom({ context: e.target.value })}
                placeholder="Social interactions and unfamiliar situations."
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="idiom-tip" className={labelClass}>
                IELTS usage tip <span className="text-[#899889] font-normal">(optional)</span>
              </label>
              <input
                id="idiom-tip"
                type="text"
                value={content.idiom.ieltsTip}
                disabled={disabled}
                onChange={(e) => onChangeIdiom({ ieltsTip: e.target.value })}
                placeholder="Ideal for Speaking Part 1 and Part 2 stories."
                className={inputClass}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
