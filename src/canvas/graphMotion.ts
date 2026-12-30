import type { Board, Card, TextCardData } from '../types/board';
import type { Point } from './stroke-geometry';

export function isNode(c: Card): c is TextCardData & { graphNode: true } {
  return c.type === 'text' && !!c.graphNode;
}

export function nearestNode(board: Board, p: Point, exclude?: string) {
  let nearest: string | undefined;
  let limit = 14 + Math.min(42, 14 / board.camera.zoom);
  for (const c of board.cards) {
    if (!isNode(c) || c.id === exclude) continue;
    const distance = Math.hypot(c.x + c.w / 2 - p.x, c.y + 10 - p.y);
    if (distance < limit) {
      nearest = c.id;
      limit = distance;
    }
  }
  return nearest;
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
