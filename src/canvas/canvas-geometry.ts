import type { Camera, Board, Card } from '../types/board';
export const MIN_ZOOM = 0.1;
export function limitCamera(c: Camera) {
  return c.zoom < MIN_ZOOM ? zoomAt(c, innerWidth / 2, innerHeight / 2, MIN_ZOOM) : c;
}
export function minimumSize(c: Card) {
  return {
    minW: c.type === 'checklist' ? 200 : c.type === 'file' ? 220 : c.type === 'media' ? 80 : 140,
    minH: c.type === 'checklist' ? 120 : c.type === 'media' ? 60 : 80,
  };
}
export const screenToWorld = (x: number, y: number, c: Camera) => ({
  x: (x - c.x) / c.zoom,
  y: (y - c.y) / c.zoom,
});
export function zoomAt(c: Camera, x: number, y: number, target: number) {
  const zoom = Math.min(4, Math.max(MIN_ZOOM, target));
  const p = screenToWorld(x, y, c);
  return { x: x - p.x * zoom, y: y - p.y * zoom, zoom };
}
export function contentBounds({ cards, lines, strokes }: Pick<Board, 'cards' | 'lines' | 'strokes'>) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  function include(x: number, y: number) {
    left = Math.min(x, left);
    right = Math.max(x, right);
    top = Math.min(y, top);
    bottom = Math.max(y, bottom);
  }
  for (const c of cards) {
    include(c.x, c.y);
    include(c.x + c.w, c.y + c.h);
  }
  for (const l of lines) {
    if (!l.fromCardId) include(l.x1, l.y1);
    if (!l.toCardId) include(l.x2, l.y2);
  }
  for (const s of strokes) for (let i = 0; i < s.points.length; i += 3) include(s.points[i], s.points[i + 1]);
  return { left, right, top, bottom };
}
export function fit(b: Board, panel = false, edge = 'right', sidebar = 0) {
  const { left, right, top, bottom } = contentBounds(b);
  if (!Number.isFinite(left)) return { x: 0, y: 0, zoom: 1 };
  const margin = panel && innerWidth > 700 ? 290 : 0;
  const width = innerWidth - margin - sidebar;
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(4, (width - 160) / (right - left), (innerHeight - 160) / (bottom - top)),
  );
  return {
    x: sidebar + (edge === 'left' ? margin : 0) + (width - (left + right) * zoom) / 2,
    y: (innerHeight - (top + bottom) * zoom) / 2,
    zoom,
  };
}
