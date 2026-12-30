import { fonts } from './appearance';
import type { TextCardData } from '../types/board';
const measure = document.createElement('canvas').getContext('2d')!;
export function labelFont(c: TextCardData) {
  return (
    (c.italic ? 'italic ' : '') + c.fontWeight +
    ' ' +
    c.fontSize +
    'px ' +
    fonts[c.fontFamily].replace('var(--font-sans)', '"Inter Variable"')
  );
}
export function labelSize(c: TextCardData) {
  if (c.graphNode) return c;
  measure.font = labelFont(c);
  let width = 24,
    rows = 0;
  for (const line of c.text.split('\n')) {
    const w = measure.measureText(line).width;
    width = Math.max(width, w + 5);
    rows += Math.max(1, Math.ceil(w / 3995));
  }
  return {
    ...c,
    w: Math.min(4000, Math.ceil(width)),
    h: Math.min(4000, Math.ceil(rows * c.fontSize * 1.35) + 2),
  };
}
