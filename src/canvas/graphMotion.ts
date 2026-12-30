import type { Board, Card, TextCardData } from '../types/board';
import { endpoints, type Point } from './stroke-geometry';
import { order } from '../lib/appearance';

export function isNode(c: Card): c is TextCardData & { graphNode: true } {
  return c.type === 'text' && !!c.graphNode;
}

export function snapPoint(board: Board, p: Point, settings: { graphSnap: boolean; objectSnap: boolean }, exclude?: string) {
  if (!settings.graphSnap && !settings.objectSnap) return { ...p, card: undefined };
  const radius = Math.min(42, 14 / board.camera.zoom);
  let nearest: Card | undefined;
  let best = radius;
  for (const c of board.cards) {
    if (c.id === exclude) continue;
    const node = isNode(c);
    if (node ? !settings.graphSnap : !settings.objectSnap) continue;
    const d = node
      ? Math.max(0, Math.hypot(c.x + c.w / 2 - p.x, c.y + 10 - p.y) - 14)
      : Math.hypot(Math.max(c.x - p.x, 0, p.x - c.x - c.w), Math.max(c.y - p.y, 0, p.y - c.y - c.h));
    if (d < best || (d === best && nearest && order(c, nearest) >= 0)) {
      nearest = c;
      best = d;
    }
  }
  if (nearest || !settings.objectSnap) return { ...p, card: nearest };
  let point = p;
  best = Math.min(radius, 7 / board.camera.zoom);
  function segment(x: number, y: number, u: number, v: number) {
    if (p.x < Math.min(x,u)-best || p.x > Math.max(x,u)+best ||
        p.y < Math.min(y,v)-best || p.y > Math.max(y,v)+best) return;
    const dx = u-x, dy = v-y;
    const t = Math.max(0, Math.min(1, ((p.x-x)*dx + (p.y-y)*dy) / (dx*dx + dy*dy || 1)));
    const hit = { x: x + t*dx, y: y + t*dy };
    const d = Math.hypot(hit.x-p.x, hit.y-p.y);
    if (d < best) { point = hit; best = d; }
  }
  for (const l of board.lines) {
    const [a,b] = endpoints(l, board.cards);
    segment(a.x,a.y,b.x,b.y);
  }
  for (const { points: s } of board.strokes)
    for (let i=3; i<s.length; i+=3) segment(s[i-3],s[i-2],s[i],s[i+1]);
  return { ...point, card: undefined };
}

export function graphMotion(board: Board, selected: Set<string>) {
  const bodies = board.cards.filter(isNode).map(card => ({
    card, x: card.x, y: card.y, vx: 0, vy: 0, held: selected.has(card.id) || card.locked,
    links: new Set<string>(),
  }));
  const byId = new Map(bodies.map(b => [b.card.id, b]));
  for (const line of board.lines) {
    const a = byId.get(line.fromCardId ?? ''), b = byId.get(line.toCardId ?? '');
    if (!a || !b || a === b) continue;
    a.links.add(b.card.id);
    b.links.add(a.card.id);
  }
  const source = byId.get([...selected][0]);
  if (!source || selected.size !== 1) return;
  // Ближайшие узлы участвуют в отталкивании, даже если у них нет общей связи.
  const component = new Set(bodies.filter(b =>
    Math.hypot(source.x - b.x, source.y - b.y) < 360).map(b => b.card.id));
  for (const id of component) {
    for (const next of byId.get(id)!.links) component.add(next);
  }
  const group = bodies.filter(b => component.has(b.card.id));
  if (group.length < 2) return;
  const centerX = group.reduce((sum, b) => sum + b.x, 0) / group.length;
  const centerY = group.reduce((sum, b) => sum + b.y, 0) / group.length;
  const springs = group.flatMap(a => [...a.links].filter(id => id > a.card.id).map(id => {
    const b = byId.get(id)!;
    return { a, b, strength: 165 / Math.max(a.links.size, b.links.size) };
  }));
  const gravity = 66 / Math.sqrt(Math.max(1, group.length / 3));
  const charge = gravity * 170 ** 2 / Math.min(3, group.length);

  function step(dt: number) {
    for (const b of group) {
      if (b.held) continue;
      b.vx += (centerX - b.x) * gravity * dt;
      b.vy += (centerY - b.y) * gravity * dt;
    }
    for (const { a, b, strength } of springs) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const distance = Math.hypot(dx, dy) || 0.001;
      const f = (distance - 256) * strength * dt / distance;
      if (!a.held) { a.vx += dx * f; a.vy += dy * f; }
      if (!b.held) { b.vx -= dx * f; b.vy -= dy * f; }
    }
    const cells = new Map<string, typeof group>();
    for (const a of group) {
      const x = Math.floor(a.x / 480), y = Math.floor(a.y / 480);
      for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++) {
        const near = cells.get(i + ',' + j);
        if (!near) continue;
        for (const b of near) {
          const dx = b.x - a.x || 0.01, dy = b.y - a.y;
          const distance = Math.hypot(dx, dy);
          if (distance >= 480) continue;
          const f = charge * dt * Math.min(1, (480 - distance) / 100) / (distance * Math.max(30, distance));
          if (!a.held) { a.vx -= dx * f; a.vy -= dy * f; }
          if (!b.held) { b.vx += dx * f; b.vy += dy * f; }
        }
      }
      const key = x + ',' + y;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key)!.push(a);
    }
    const damping = Math.exp(-22 * dt);
    for (const b of group) {
      if (b.held) continue;
      b.vx *= damping;
      b.vy *= damping;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
  }
  let settlingTime = 0;
  return (cards: Card[], elapsed: number, released = false) => {
    if (source.held) {
      const dragged = cards.find(c => c.id === source.card.id)!;
      source.x = dragged.x;
      source.y = dragged.y;
      source.held = !released;
    }
    if (released) settlingTime += elapsed;
    const cooling = Math.exp(-settlingTime / 770);
    const dt = Math.min(0.08, elapsed / 1000) * cooling;
    const count = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < count; i++) step(dt / count);
    return {
      moving: group.some(b => Math.hypot(b.vx, b.vy) * cooling > 1),
      cards: cards.map(c => {
        const b = byId.get(c.id);
        return !b || b.held || !component.has(c.id) ? c : { ...c, x: b.x, y: b.y };
      }),
    };
  };
}
