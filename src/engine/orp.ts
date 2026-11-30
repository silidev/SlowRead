export interface OrpParts {
  readonly before: string;
  readonly pivot: string;
  readonly after: string;
  readonly pivotIndex: number;
}

const LEADING_PUNCT_RE = /^[„"“'‘«(\[{\-–—]+/;
const TRAILING_PUNCT_RE = /[.,!?;:…"'”’»)\]}\-–—]+$/;

export function computeOrpIndex(word: string): number {
  if (word.length <= 1) {
    return 0;
  }

  const leadingMatch = word.match(LEADING_PUNCT_RE);
  const trailingMatch = word.match(TRAILING_PUNCT_RE);
  const leadingLen = leadingMatch ? leadingMatch[0].length : 0;
  const trailingLen = trailingMatch ? trailingMatch[0].length : 0;
  const coreLen = Math.max(1, word.length - leadingLen - trailingLen);

  let coreOffset: number;
  if (coreLen <= 1) {
    coreOffset = 0;
  } else if (coreLen <= 5) {
    coreOffset = 1;
  } else if (coreLen <= 9) {
    coreOffset = 2;
  } else if (coreLen <= 13) {
    coreOffset = 3;
  } else {
    coreOffset = Math.min(coreLen - 1, Math.round(coreLen * 0.28));
  }

  return Math.min(word.length - 1, leadingLen + coreOffset);
}

export function splitWordByOrp(word: string): OrpParts {
  if (word.length === 0) {
    return { before: '', pivot: '', after: '', pivotIndex: 0 };
  }
  const pivotIndex = computeOrpIndex(word);
  return {
    before: word.slice(0, pivotIndex),
    pivot: word.charAt(pivotIndex),
    after: word.slice(pivotIndex + 1),
    pivotIndex,
  };
}
