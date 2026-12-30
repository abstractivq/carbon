import type { Board, Line, Stroke } from '../types/board';
import { endpoints, pathPoints } from './stroke-geometry';
export const lightLayers = new WeakSet<CanvasRenderingContext2D>();
function inkColor(ctx: CanvasRenderingContext2D, color: string) {
  if (!lightLayers.has(ctx)) return color;
  return /^#([a-f][0-9a-f])\1\1$/i.test(color) ? '#393939' : color;
}
const paths = new WeakMap<Stroke, Path2D[]>();
export const thickness = (s: Stroke) => s.width * (0.6 + 0.4 * s.density);

function penOutline(p: number[], width: number) {
  const path = new Path2D();
  const length = [0];
  for (let i = 3; i < p.length; i += 3)
    length.push(length[i / 3 - 1] + Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]));
  let previous = 0;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i],
      y = p[i + 1];
    const taper = 1 - 0.4 * Math.max(0, (length[i / 3] / (length.at(-1) || 1) - 0.92) / 0.08);
    const r = width * 0.5 * (0.35 + 0.65 * p[i + 2]) * taper;
    path.moveTo(x + r, y);
    path.arc(x, y, r, 0, Math.PI * 2);
    if (i) {
      const a = p[i - 3],
        b = p[i - 2],
        dist = Math.hypot(x - a, y - b) || 1;
      const nx = (b - y) / dist,
        ny = (x - a) / dist;
      path.moveTo(a + nx * previous, b + ny * previous);
      path.lineTo(a - nx * previous, b - ny * previous);
      path.lineTo(x - nx * r, y - ny * r);
      path.lineTo(x + nx * r, y + ny * r);
      path.closePath();
    }
    previous = r;
  }
  return path;
}
function makePaths(s: Stroke, live: boolean) {
  const cached = paths.get(s);
  if (cached) return cached;
  const p = pathPoints(s, live);
  let seed = 1;
  for (const ch of s.id) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - 0.5) * 1.2;
  };
  const result: Path2D[] = [];
  if (s.tool === 'pen') result.push(penOutline(p, thickness(s)));
  else
    for (let j = 0; j < (s.tool === 'pencil' ? 3 : 1); j++) {
      const path = new Path2D();
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i] + (s.tool === 'pencil' ? noise() : 0),
          y = p[i + 1] + (s.tool === 'pencil' ? noise() : 0);
        if (i === 0) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
      result.push(path);
    }
  if (!live) paths.set(s, result);
  return result;
}
export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, live = false) {
  if (s.points.length < 6) return;
  ctx.save();
  ctx.lineWidth = thickness(s);
  ctx.strokeStyle = ctx.fillStyle = inkColor(ctx, s.color);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.globalAlpha = (s.opacity * (0.55 + 0.45 * s.density)) / (s.tool === 'pencil' ? 2.2 : 1);
  for (const path of makePaths(s, live)) {
    if (s.tool === 'pen') ctx.fill(path);
    else ctx.stroke(path);
  }
  ctx.restore();
}
export function drawLine(ctx: CanvasRenderingContext2D, l: Line, b: Board, scale: number) {
  const [a, d] = endpoints(l, b.cards);
  const target = l.arrow && l.toCardId && b.cards.find(c => c.id === l.toCardId);
  const inset = target && target.type === 'text' && target.graphNode ? 14 : 0;
  const length = Math.hypot(d.x - a.x, d.y - a.y) - inset;
  if (length < 0.1) return;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.atan2(d.y - a.y, d.x - a.x));
  ctx.globalAlpha = l.opacity;
  ctx.fillStyle = ctx.strokeStyle = inkColor(ctx, l.color);
  ctx.lineWidth = Math.max(l.width, 0.8 / scale);
  const tip = l.arrow ? Math.min(length * 0.5, 6 / scale) : 0;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length - tip * 0.8, 0);
  ctx.stroke();
  if (tip) {
    ctx.beginPath();
    ctx.moveTo(length, 0);
    ctx.lineTo(length - tip, tip * 0.46);
    ctx.lineTo(length - tip, -tip * 0.46);
    ctx.closePath();
    ctx.fill();
  }
  for (const x of [l.fromCardId ? 0 : null, l.toCardId && !tip ? length : null]) {
    if (x === null) continue;
    ctx.beginPath();
    ctx.arc(x, 0, 2.5 / scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
const bounds = new WeakMap<Stroke, { left: number; top: number; right: number; bottom: number }>();
function strokeBounds(s: Stroke) {
  let box = bounds.get(s);
  if (!box) {
    let x = Infinity,
      y = Infinity,
      x2 = -Infinity,
      y2 = -Infinity;
    for (let i = 0; i < s.points.length; i += 3) {
      x = Math.min(x, s.points[i]);
      y = Math.min(y, s.points[i + 1]);
      x2 = Math.max(x2, s.points[i]);
      y2 = Math.max(y2, s.points[i + 1]);
    }
    const pad = thickness(s) + 2;
    box = { left: x - pad, top: y - pad, right: x2 + pad, bottom: y2 + pad };
    bounds.set(s, box);
  }
  return box;
}

const outlines = new WeakMap<Stroke, Path2D>();
function drawOverview(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  let path = outlines.get(stroke);
  if (!path) {
    const p = stroke.points;
    path = new Path2D();
    path.moveTo(p[0], p[1]);
    for (let i = 3; i < p.length - 3; i += 3)
      path.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 3]) / 2, (p[i + 1] + p[i + 4]) / 2);
    path.lineTo(p[p.length - 3], p[p.length - 2]);
    outlines.set(stroke, path);
  }
  ctx.globalAlpha = stroke.opacity * (0.55 + 0.45 * stroke.density);
  ctx.strokeStyle = inkColor(ctx, stroke.color);
  ctx.lineWidth = thickness(stroke) * (stroke.tool === 'pen' ? 0.35 + 0.65 * stroke.points[2] : 1);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.stroke(path);
}

export function drawInk(
  ctx: CanvasRenderingContext2D,
  b: Board,
  scale: number,
  hidden?: Set<string>,
  only: 'lines' | 'strokes' | 'all' = 'all',
  overview = false,
) {
  const items =
    only === 'all' && !b.lines.length ? b.strokes : only === 'all'
      ? [...b.strokes, ...b.lines].sort((a, d) => a.createdAt - d.createdAt)
      : only === 'lines'
        ? b.lines
        : b.strokes;
  const { a, d, e, f } = ctx.getTransform();
  const left = -e / a,
    top = -f / d,
    right = (ctx.canvas.width - e) / a,
    bottom = (ctx.canvas.height - f) / d;
  if (overview) ctx.save();
  for (const item of items) {
    if (hidden?.has(item.id)) continue;
    if ('points' in item) {
      const box = strokeBounds(item);
      if (box.right < left || box.left > right || box.bottom < top || box.top > bottom) continue;
      if (overview) drawOverview(ctx, item);
      else drawStroke(ctx, item);
    } else drawLine(ctx, item, b, scale);
  }
  if (overview) ctx.restore();
}
