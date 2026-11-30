import type { PunctuationPause, WordToken } from '../types';

const LETTER_OR_DIGIT_RE = /[\p{L}\p{N}]/gu;
const SENTENCE_END_RE = /[.!?…]["'»”)\]]*$/;
const COMMA_PAUSE_RE = /[,;:—–]["'»”)\]]*$/;

export function countLetters(word: string): number {
  const matches = word.match(LETTER_OR_DIGIT_RE);
  return matches ? matches.length : Math.max(1, word.length);
}

export function detectPunctuationPause(word: string): PunctuationPause {
  if (SENTENCE_END_RE.test(word)) {
    return 'sentence';
  }
  if (COMMA_PAUSE_RE.test(word)) {
    return 'comma';
  }
  return 'none';
}

export function tokenizeText(rawText: string): WordToken[] {
  const normalized = rawText.replace(/\r\n?/g, '\n').trim();
  if (normalized.length === 0) {
    return [];
  }

  const paragraphs = normalized
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  const tokens: WordToken[] = [];
  let sentenceIndex = 0;

  for (const paragraph of paragraphs) {
    const rawWords = paragraph.split(/\s+/).filter((w) => w.length > 0);
    for (let i = 0; i < rawWords.length; i += 1) {
      const text = rawWords[i] ?? '';
      const punctuationPause = detectPunctuationPause(text);
      const paragraphEnd = i === rawWords.length - 1;

      tokens.push({
        text,
        index: tokens.length,
        letterCount: countLetters(text),
        punctuationPause,
        paragraphEnd,
        sentenceIndex,
      });

      if (punctuationPause === 'sentence' || paragraphEnd) {
        sentenceIndex += 1;
      }
    }
  }

  return tokens;
}

export function getSentenceRange(
  tokens: readonly WordToken[],
  currentIndex: number,
): { start: number; end: number } {
  if (tokens.length === 0) {
    return { start: 0, end: 0 };
  }
  const safeIndex = Math.max(0, Math.min(currentIndex, tokens.length - 1));
  const currentSentence = tokens[safeIndex]?.sentenceIndex ?? 0;

  let start = safeIndex;
  while (start > 0 && tokens[start - 1]?.sentenceIndex === currentSentence) {
    start -= 1;
  }

  let end = safeIndex;
  while (end < tokens.length - 1 && tokens[end + 1]?.sentenceIndex === currentSentence) {
    end += 1;
  }

  return { start, end };
}
