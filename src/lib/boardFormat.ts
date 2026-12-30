import type { Board, Card, CardColorId } from '../types/board';
export const colors: CardColorId[] = [
  'blue',
  'orange',
  'green',
  'violet',
  'yellow',
  'cyan',
  'red',
  'lime',
  'pink',
  'gray',
];
export const fonts = {
  roboto: '"Roboto Variable", sans-serif',
  lora: '"Lora Variable", sans-serif',
  oswald: '"Oswald Variable", sans-serif',
  nunito: '"Nunito Variable", sans-serif',
  rubik: '"Rubik Variable", sans-serif',
  caveat: '"Caveat Variable", sans-serif',

  inter: 'var(--font-sans)',
  manrope: '"Manrope Variable", sans-serif',
  mono: '"JetBrains Mono Variable",monospace',
  serif: 'Georgia, "Noto Serif", serif',
  display: '"Space Grotesk Variable","Unbounded Variable",sans-serif',
};
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const range = (n: unknown, min: number, max: number) => finite(n) && n >= min && n <= max;
const string = (v: unknown) => typeof v === 'string';
const hex = (v: unknown) => typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);

export function validCards(input: unknown): input is Card[] {
  if (!Array.isArray(input)) return false;
  const cards: Card[] = input;
  return (
    cards.every(
      (c) =>
        c &&
        string(c.id) &&
        finite(c.x) &&
        finite(c.y) &&
        range(c.w, 1, 4000) &&
        range(c.h, 1, 4000) &&
        finite(c.z) &&
        colors.includes(c.color) &&
        ['soft', 'solid'].includes(c.fill) &&
        range(c.opacity, 0.2, 1) &&
        range(c.radius, 0, 32) &&
        [c.pinned, c.collapsed, c.locked].every((v) => typeof v === 'boolean') &&
        finite(c.collapsedH) &&
        finite(c.createdAt) &&
        finite(c.updatedAt) &&
        ((c.type === 'text' &&
          (c.italic === undefined || typeof c.italic === 'boolean') &&
          (c.underline === undefined || typeof c.underline === 'boolean') &&
          (c.free === undefined || typeof c.free === 'boolean') &&
          (c.graphNode === undefined || typeof c.graphNode === 'boolean') &&
          (c.captions === undefined || (c.captions && typeof c.captions === 'object' &&
            !Array.isArray(c.captions) && Object.values(c.captions).every(string))) &&
          (c.links === undefined ||
            (!!c.links &&
              typeof c.links === 'object' &&
              !Array.isArray(c.links) &&
              Object.values(c.links).every(string))) &&
          string(c.title) &&
          string(c.text) &&
          Object.hasOwn(fonts, c.fontFamily) &&
          (c.textColor === undefined || /^#[0-9a-f]{6}$/i.test(c.textColor)) &&
          range(c.fontSize, 11, 72) &&
          [400, 500, 600, 700].includes(c.fontWeight) &&
          ['left', 'right', 'center'].includes(c.textAlign)) ||
          ((c.type === 'media' || c.type === 'file') &&
            string(c.name) &&
            string(c.mime) &&
            string(c.blobId) &&
            (c.type === 'file'
              ? finite(c.size) && c.size >= 0
              : range(c.naturalW, 1, 1e8) &&
                range(c.naturalH, 1, 1e8) &&
                ['image', 'video'].includes(c.kind) &&
                string(c.caption) &&
                ['contain', 'cover'].includes(c.fit))) ||
          (c.type === 'checklist' &&
            string(c.title) &&
            Array.isArray(c.items) &&
            c.items.every((i) => i && string(i.text) && typeof i.done === 'boolean'))),
    ) && new Set(cards.map((c) => c.id)).size === cards.length
  );
}
export function checkBoard(b: Board, format = 'spatial-notes-board', version = 1) {
  const bg = b.background;
  if (
    format !== 'spatial-notes-board' ||
    version !== 1 ||
    !string(b.title) ||
    !b.title.trim() ||
    !validCards(b.cards) ||
    !finite(b.camera.x) ||
    !finite(b.camera.y) ||
    !range(b.camera.zoom, 0.00001, 4) ||
    !['dots', 'grid', 'plain', 'noise'].includes(bg.kind) ||
    !hex(bg.bg) ||
    !hex(bg.accent) ||
    !range(bg.opacity, 0, 0.2) ||
    !range(bg.step, 16, 64) ||
    !Array.isArray(b.lines) ||
    !b.lines.every((l) => string(l.id) && finite(l.createdAt) && typeof l.arrow === 'boolean' &&
      range(l.width, 0.1, 40) && range(l.opacity, 0, 1) &&
      [l.x1, l.y1, l.x2, l.y2].every(finite) && hex(l.color)) ||
    !Array.isArray(b.strokes) ||
    !b.strokes.every(
      (s) =>
        Array.isArray(s.points) &&
        s.points.length >= 6 &&
        s.points.length % 3 === 0 &&
        s.points.every((v, i) => i % 3 === 2 ? range(v, 0, 1) : finite(v)) &&
        string(s.id) &&
        ['marker', 'pen', 'pencil'].includes(s.tool) &&
        range(s.density, 0, 1) &&
        range(s.width, 0.1, 40) &&
        range(s.opacity, 0, 1) && finite(s.createdAt) &&
        hex(s.color),
    )
  )
    throw Error();
}
