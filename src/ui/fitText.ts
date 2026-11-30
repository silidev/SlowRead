import { splitWordByOrp } from '../engine/orp';

const MIN_FONT_SIZE_PX = 16;
const SAFETY_MARGIN_RATIO = 0.92;

let measureContext: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureContext) {
    return measureContext;
  }
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  measureContext = canvas.getContext('2d');
  return measureContext;
}

function measureWidth(text: string, fontSizePx: number, fontFamily: string, fontWeight = '600'): number {
  const ctx = getMeasureContext();
  if (!ctx) {
    return text.length * fontSizePx * 0.6;
  }
  ctx.font = `${fontWeight} ${fontSizePx}px ${fontFamily}`;
  return ctx.measureText(text).width;
}

export function computeFittedFontSize(
  word: string,
  preferredFontSizePx: number,
  containerWidthPx: number,
  fontFamily: string,
  orpEnabled: boolean,
): number {
  if (word.length === 0 || containerWidthPx <= 0) {
    return preferredFontSizePx;
  }

  const usableWidth = containerWidthPx * SAFETY_MARGIN_RATIO;

  if (!orpEnabled) {
    const width = measureWidth(word, preferredFontSizePx, fontFamily);
    if (width <= usableWidth) {
      return preferredFontSizePx;
    }
    const scaled = Math.floor((preferredFontSizePx * usableWidth) / width);
    return Math.max(MIN_FONT_SIZE_PX, scaled);
  }

  // With ORP centered at 50% of the stage, both left side and right side must fit inside usableWidth / 2
  const parts = splitWordByOrp(word);
  const pivotHalf = measureWidth(parts.pivot, preferredFontSizePx, fontFamily, '700') / 2;
  const leftNeeded = measureWidth(parts.before, preferredFontSizePx, fontFamily) + pivotHalf;
  const rightNeeded = measureWidth(parts.after, preferredFontSizePx, fontFamily) + pivotHalf;
  const maxHalfNeeded = Math.max(leftNeeded, rightNeeded);
  const halfBudget = usableWidth / 2;

  if (maxHalfNeeded <= halfBudget) {
    return preferredFontSizePx;
  }

  const scaled = Math.floor((preferredFontSizePx * halfBudget) / maxHalfNeeded);
  return Math.max(MIN_FONT_SIZE_PX, scaled);
}
