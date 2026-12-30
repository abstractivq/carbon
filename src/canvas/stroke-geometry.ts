import type { Card, Line, Stroke } from '../types/board';
export type Point = { x: number; y: number };
const at = (p: number[], i: number) => ({ x: p[i], y: p[i + 1] });
const sq = (a: number) => a * a;
function distance2(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    y = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1)));
  return sq(p.x - a.x - x * t) + sq(p.y - a.y - y * t);
}
export function simplify(p: number[], pressure = false, epsilon = 0.35) {
  if (p.length < 9) return p;
  const keep = new Set([0, p.length - 3]),
    stack = [[0, p.length - 3]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let max = epsilon ** 2,
      far = a;
    for (let i = a + 3; i < b; i += 3) {
      const weight = p[a + 2] + ((p[b + 2] - p[a + 2]) * (i - a)) / (b - a);
      const d = distance2(at(p, i), at(p, a), at(p, b)) + (pressure ? sq(4 * (p[i + 2] - weight)) : 0);
      if (d > max) {
        max = d;
        far = i;
      }
    }
    if (far !== a) {
      keep.add(far);
      stack.push([a, far], [far, b]);
    }
  }
  return p.filter((_, i) => keep.has(i - (i % 3)));
}
function center(c: Card) {
  return { x: c.x + c.w / 2, y: c.y + (c.type === 'text' && c.graphNode ? 10 : c.h / 2) };
}
function anchor(c: Card, to: Point) {
  const { x, y } = center(c);
  if (c.type === 'text' && c.graphNode) return { x, y };
  const dx = to.x - x,
    dy = to.y - y;
  if (!dx && !dy) return { x: x + c.w / 2, y };
  const k = 0.5 / Math.max(Math.abs(dx) / c.w, Math.abs(dy) / c.h);
  return { x: x + dx * k, y: y + dy * k };
}
export function endpoints(l: Line, cards: Card[]) {
  const a = l.fromCardId ? cards.find((c) => c.id === l.fromCardId) : null;
  const b = l.toCardId ? cards.find((c) => c.id === l.toCardId) : null;
  const start = a ? center(a) : { x: l.x1, y: l.y1 },
    end = b ? center(b) : { x: l.x2, y: l.y2 };
  return [a ? anchor(a, end) : start, b ? anchor(b, start) : end];
}
function side(a: Point, b: Point, p: Point) {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
}
function intersects(a: Point, b: Point, c: Point, d: Point, r: number) {
  if (
    Math.max(a.x, b.x) + r < Math.min(c.x, d.x) ||
    Math.max(a.y, b.y) + r < Math.min(c.y, d.y) ||
    Math.min(a.x, b.x) - r > Math.max(c.x, d.x) ||
    Math.min(a.y, b.y) - r > Math.max(c.y, d.y)
  )
    return false;
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  return Math.min(distance2(c, a, b), distance2(d, a, b), distance2(a, c, d), distance2(b, c, d)) <= r * r;
}

// Одинаковые точки для пера, ластика и миниатюр.
const cache = new WeakMap<Stroke, number[]>();
export function pathPoints(s: Stroke, live = false) {
  const stored = cache.get(s);
  if (stored) return stored;
  const p = s.points;
  if (p.length < 9) {
    if (s.tool !== 'pen' || p.length < 6) return p;
    return [
      p[0],
      p[1],
      p[2],
      p[0] * 0.08 + p[3] * 0.92,
      p[1] * 0.08 + p[4] * 0.92,
      p[2] * 0.08 + p[5] * 0.92,
      p[3],
      p[4],
      p[5],
    ];
  }
  const out = p.slice(0, 3);
  for (let i = 3; i < p.length - 3; i += 3) {
    const start = out.length - 3,
      last = i === p.length - 6;
    const count = Math.max(
      2,
      Math.min(24, Math.ceil(Math.hypot(p[i + 3] - p[i - 3], p[i + 4] - p[i - 2]) / 4)),
    );
    for (let j = 1; j <= count; j++) {
      const t = j / count;
      for (let a = 0; a < 3; a++) {
        const end = last ? p[i + 3 + a] : (p[i + a] + p[i + 3 + a]) / 2;
        out.push(sq(1 - t) * out[start + a] + 2 * (1 - t) * t * p[i + a] + sq(t) * end);
      }
    }
  }
  if (!live) cache.set(s, out);
  return out;
}
export function hitStroke(s: Stroke, a: Point, b: Point, r: number) {
  const p = pathPoints(s);
  for (let i = 3; i < p.length; i += 3)
    if (intersects(a, b, at(p, i - 3), at(p, i), r + s.width / 2)) return true;
  return false;
}
export function hitLine(l: Line, cards: Card[], a: Point, b: Point, r: number) {
  const [c, d] = endpoints(l, cards);
  return intersects(a, b, c, d, r + l.width / 2);
}
