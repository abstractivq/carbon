import { tr } from '../i18n';
import { snapPoint, isNode } from './graphMotion';
import { useLayoutEffect, useRef, type PointerEvent } from 'react';
import { match, normalize } from '../lib/hotkeys';
import { prefs, usePrefs } from '../stores/preferences';
import { id } from '../db/seed';
import type { Board, Line, Stroke } from '../types/board';
import type { Editor } from '../hooks/useEditor';

import { screenToWorld } from './canvas-geometry';
import { lightLayers, drawInk, drawLine, drawStroke } from './paint';
import { endpoints, hitLine, hitStroke, simplify, type Point } from './stroke-geometry';

type Gesture = {
  pointer: number;
  start: Point;
  last: Point;
  distance: number;
  time: number;
  stroke?: Stroke;
  line?: Line;
  hidden?: Set<string>;
  origin?: string;
};
export function prepare(canvas: HTMLCanvasElement, b: Board, margin = 0) {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round((innerWidth + 2 * margin) * dpr),
    h = Math.round((innerHeight + 2 * margin) * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  canvas.style.width = margin ? innerWidth + 2 * margin + 'px' : '';
  canvas.style.height = margin ? innerHeight + 2 * margin + 'px' : '';
  canvas.style.transform = margin ? 'translate3d(' + -margin + 'px,' + -margin + 'px,0)' : '';
  const ctx = canvas.getContext('2d')!;
  if (prefs().theme === 'light' && b.background.bg.toLowerCase() === '#151515') lightLayers.add(ctx);
  else lightLayers.delete(ctx);
  ctx.resetTransform();
  ctx.clearRect(0, 0, w, h);
  const { zoom, x, y } = b.camera;
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (x + margin), dpr * (y + margin));
  return ctx;
}
export function grid(ctx: CanvasRenderingContext2D, b: Board, margin = 0) {
  const bg = b.background;
  if (bg.kind !== 'grid' && bg.kind !== 'dots') return;
  const { x, y, zoom } = b.camera;
  const dpr = devicePixelRatio || 1;
  let step = bg.step * zoom;
  while (step < 14) step *= 2;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const accent = lightLayers.has(ctx) && bg.accent === '#323232' ? '#d2d2d2' : bg.accent;
  ctx.fillStyle = accent;
  ctx.globalAlpha = Math.min(1, bg.opacity * 5 + Math.sqrt(bg.opacity) * 1.5);
  const width = innerWidth + 2 * margin,
    height = innerHeight + 2 * margin;
  const x0 = (x + margin) % step,
    y0 = (y + margin) % step;
  if (bg.kind === 'grid') {
    for (let i = x0; i < width; i += step) ctx.fillRect(i, 0, 1, height);
    for (let j = y0; j < height; j += step) ctx.fillRect(0, j, width, 1);
  } else {
    // Одна текстура на сетку вместо тысяч дуг. Дробный шаг сохраняется в матрице.
    const tile = document.createElement('canvas');
    const side = Math.ceil(step * dpr);
    tile.width = tile.height = side;
    const dot = tile.getContext('2d')!;
    dot.fillStyle = accent;
    dot.beginPath();
    dot.arc(side / 2, side / 2, side / step, 0, Math.PI * 2);
    dot.fill();
    const pattern = ctx.createPattern(tile, 'repeat');
    if (pattern) {
      pattern.setTransform(new DOMMatrix().translate(x0 - step / 2, y0 - step / 2).scale(step / side));
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
    }
  }
  ctx.restore();
}
export function useDrawTool(ed: Editor, hand: boolean) {
  const base = useRef<HTMLCanvasElement>(null),
    upper = useRef<HTMLCanvasElement>(null),
    live = useRef<HTMLCanvasElement>(null);
  const ring = useRef<HTMLDivElement>(null),
    gesture = useRef<Gesture | null>(null);
  const frame = useRef(0),
    dirty = useRef(true);
  const { tool, settings } = ed;
  const brush = tool === 'pen' || tool === 'marker' || tool === 'pencil' ? settings[tool] : null;
  const drawing = !!brush || tool === 'eraser';
  const { current, commit } = ed.history;
  const over = settings.over;
  const cached = useRef<{
    board: Board;
    overview: boolean;
    over: boolean;
    margin: number;
    width: number;
    height: number;
    dpr: number;
  } | null>(null);
  const settle = useRef(0);
  const hasLive = useRef(false);
  function redrawAtRest() {
    settle.current = window.setTimeout(() => {
      cached.current = null;
      request(true);
    }, 180);
  }
  function reuse(b: Board, preview = false) {
    const c = cached.current;
    if (
      !c ||
      c.width !== innerWidth ||
      c.height !== innerHeight ||
      c.dpr !== devicePixelRatio ||
      c.over !== over ||
      c.board.background !== b.background ||
      c.board.strokes !== b.strokes ||
      c.board.lines !== b.lines ||
      (b.lines.length && c.board.cards !== b.cards)
    )
      return false;
    const old = c.board.camera,
      scale = b.camera.zoom / old.zoom;
    const x = b.camera.x - (old.x + c.margin) * scale,
      y = b.camera.y - (old.y + c.margin) * scale;
    if (
      scale > (c.overview ? 1.8 : 1.45) ||
      x > 0 ||
      y > 0 ||
      x + (innerWidth + c.margin * 2) * scale < innerWidth ||
      y + (innerHeight + c.margin * 2) * scale < innerHeight
    )
      return false;
    const transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
    base.current!.style.transform = transform;
    if (over) upper.current!.style.transform = transform;
    clearTimeout(settle.current);
    if (!preview && (c.overview || scale !== 1 || !Number.isInteger(x * devicePixelRatio) || !Number.isInteger(y * devicePixelRatio)))
      redrawAtRest();
    return true;
  }
  function paint(board?: Board) {
    frame.current = 0;
    const b = board ?? current(),
      g = gesture.current;
    if (!base.current || !upper.current || !live.current || !b) return;
    if (dirty.current) {
      clearTimeout(settle.current);
      if (g?.hidden || !reuse(b)) {
        // Запас по краям позволяет сдвигать готовые слои между перерисовками.
        const margin =
          b.strokes.length >= 100 && !g?.hidden
            ? Math.min(
                440,
                Math.ceil(Math.min(innerWidth, innerHeight) * 0.48),
                Math.floor(640 / devicePixelRatio),
              )
            : 0;
        // Во время навигации достаточно контура, нажим и фактуру возвращаем после остановки.
        const overview = !!margin && !!board && (!cached.current || cached.current.board.camera !== b.camera);
        if (overview) redrawAtRest();
        cached.current = margin
          ? { board: b, overview, margin, width: innerWidth, height: innerHeight, dpr: devicePixelRatio, over }
          : null;
        const ctx = prepare(base.current, b, margin);
        if (margin && b.background.kind !== 'noise') {
          ctx.save();
          ctx.resetTransform();
          ctx.fillStyle = lightLayers.has(ctx) ? '#fafafa' : b.background.bg;
          ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
          ctx.restore();
        }
        grid(ctx, b, margin);
        drawInk(ctx, b, b.camera.zoom, g?.hidden, over ? 'lines' : 'all', overview);
        if (over) drawInk(prepare(upper.current, b, margin), b, b.camera.zoom, g?.hidden, 'strokes', overview);
        else if (upper.current.width) upper.current.width = 0;
      }
      dirty.current = false;
    }
    if (!g?.stroke && !g?.line && !hasLive.current) return;
    hasLive.current = !!(g?.stroke || g?.line);
    const ctx = prepare(live.current, b);
    if (g?.stroke) drawStroke(ctx, g.stroke, true);
    if (g?.line && g.distance >= 4) {
      drawLine(ctx, g.line, b, b.camera.zoom);
      if (g.line.toCardId) {
        const [, end] = endpoints(g.line, b.cards);
        ctx.strokeStyle = '#b6a1ed';
        ctx.lineWidth = 2 / b.camera.zoom;
        ctx.beginPath();
        const target = b.cards.find(c => c.id === g.line?.toCardId);
        ctx.arc(end.x, end.y, target && isNode(target) ? 14 + 4 / b.camera.zoom : 6 / b.camera.zoom, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  function request(all = false) {
    dirty.current ||= all;
    if (!frame.current) frame.current = requestAnimationFrame(() => paint());
  }
  function cancel() {
    gesture.current = null;
    if (ring.current) ring.current.hidden = true;
    request(true);
  }
  const theme = usePrefs(p => p.theme);
  useLayoutEffect(() => { cached.current = null; }, [theme]);
  useLayoutEffect(() => {
    dirty.current = true;
    if (frame.current) cancelAnimationFrame(frame.current);
    paint(ed.b);
  }, [theme, ed.b.camera, ed.b.lines.length ? ed.b.cards : null, ed.b.background, ed.b.strokes, ed.b.lines, over]);
  useLayoutEffect(() => () => clearTimeout(settle.current), []);
  useLayoutEffect(() => {
    const resize = () => request(true);
    const escape = (e: KeyboardEvent) => {
      if (
        match(normalize(e), prefs().hotkeys) === 'exit' &&
        !document.querySelector('dialog,input:focus,textarea:focus')
      )
        cancel();
    };
    window.addEventListener('resize', resize);
    window.addEventListener('blur', cancel);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('keydown', escape);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      gesture.current = null;
    };
  }, [tool, over]);
  function erase(g: Gesture, p: Point) {
    const b = current(),
      r = settings.radius / b.camera.zoom;
    const hidden = g.hidden!;
    const size = hidden.size;
    for (const s of b.strokes) if (!hidden.has(s.id) && hitStroke(s, g.last, p, r)) hidden.add(s.id);
    for (const l of b.lines) if (!hidden.has(l.id) && hitLine(l, b.cards, g.last, p, r)) hidden.add(l.id);
    if (size !== hidden.size) request(true);
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (gesture.current) return true;
    const t = e.target as HTMLElement;
    if (t.closest('input,textarea')) return false;
    const right = e.button === 2;
    if (
      !right &&
      (hand ||
        e.button !== 0 ||
        !drawing ||
        e.shiftKey ||
        (t.closest('[data-card]') && !(over && !t.closest('button,.hc-size'))))
    )
      return false;
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    e.currentTarget.setPointerCapture(e.pointerId);
    const b = current(),
      p = screenToWorld(e.clientX, e.clientY, b.camera);
    const g: Gesture = { pointer: e.pointerId, start: p, last: p, time: e.timeStamp, distance: 0 };
    gesture.current = g;
    if (live.current) live.current.className = 'hc-ink ' + (over && !right ? 'hc-live-over' : 'hc-live');
    if (right) {
      g.origin = t.closest<HTMLElement>('[data-card]')?.dataset.card;
      const { width, color, opacity, arrow } = settings.line;
      const start = snapPoint(b, p, prefs());
      g.line = {
        id: id(),
        width,
        color,
        opacity,
        arrow,
        fromCardId: start.card?.id,
        createdAt: Date.now(),
        x1: start.x,
        y1: start.y,
        x2: p.x,
        y2: p.y,
      };
    } else if (tool === 'eraser') {
      g.hidden = new Set();
      erase(g, p);
    } else if (tool !== 'cursor' && tool !== 'text') {
      g.stroke = {
        id: id(),
        tool,
        ...settings[tool],
        points: [p.x, p.y, e.pointerType === 'pen' && settings.pressure ? e.pressure : 0.8],
        createdAt: Date.now(),
      };
    }
    return true;
  }
  function sample(g: Gesture, e: globalThis.PointerEvent) {
    const b = current(),
      p = screenToWorld(e.clientX, e.clientY, b.camera);
    const dist = Math.hypot(p.x - g.last.x, p.y - g.last.y);
    if (!dist) return;
    if (g.line) {
      g.distance = Math.max(g.distance, Math.hypot(p.x - g.start.x, p.y - g.start.y) * b.camera.zoom);
      const end = snapPoint(b, p, prefs(), g.line.fromCardId);
      g.line.x2 = end.x;
      g.line.y2 = end.y;
      g.line.toCardId = end.card?.id;
    } else if (g.stroke) {
      const speed = (dist * b.camera.zoom) / Math.max(1, e.timeStamp - g.time);
      const pressure =
        e.pointerType === 'pen' ? (settings.pressure ? e.pressure : 1) : Math.max(0.5, 0.95 - speed * 0.1);
      g.stroke.points.push(p.x, p.y, pressure);
      g.distance += dist;
    } else if (g.hidden) erase(g, p);
    g.last = p;
    g.time = e.timeStamp;
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (ring.current) {
      ring.current.hidden = !drawing || hand || !!g?.line;
      ring.current.style.transform =
        'translate(' + e.clientX + 'px,' + e.clientY + 'px) translate(-50%,-50%)';
    }
    if (!g || g.pointer !== e.pointerId) return false;
    const events = e.nativeEvent.getCoalescedEvents?.() || [];
    if (!g.line) for (const event of events) sample(g, event);
    sample(g, e.nativeEvent);
    request();
    return true;
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return false;
    sample(g, e.nativeEvent);
    gesture.current = null;
    const b = current();
    if (g.line) {
      if (g.distance < 4) {
        const card = b.cards.find((c) => c.id === g.origin);
        ed.choose(card ? (ed.ids.includes(card.id) ? ed.ids : [card.id]) : []);
        ed.popup({ x: e.clientX, y: e.clientY, card });
      } else {
        const [a, d] = endpoints(g.line, b.cards);
        const line = { ...g.line, x1: a.x, y1: a.y, x2: d.x, y2: d.y };
        commit({ lines: [...b.lines, line] }, tr("Линия"));
      }
    } else if (g.stroke && g.distance >= 1.5) {
      const stroke = { ...g.stroke, points: simplify(g.stroke.points, g.stroke.tool === 'pen') };
      commit({ strokes: [...b.strokes, stroke] }, tr("Штрих"));
    } else if (g.hidden?.size) {
      const removed = g.hidden;
      commit(
        {
          lines: b.lines.filter((l) => !removed.has(l.id)),
          strokes: b.strokes.filter((s) => !removed.has(s.id)),
        },
        tr("Ластик"),
      );
    }
    request(true);
    return true;
  }
  const diameter = brush ? Math.max(8, brush.width * ed.b.camera.zoom) : settings.radius * 2;
  const layers = (
    <>
      <canvas ref={base} className="hc-ink" />
      <canvas ref={upper} className="hc-ink hc-over" />
      <canvas
        ref={live}
        className={'hc-ink' + (over && !gesture.current?.line ? ' hc-live-over' : ' hc-live')}
      />
      {drawing && !hand && (
        <div
          ref={ring}
          hidden
          className="hc-brush"
          style={{
            width: diameter,
            height: diameter,
            backgroundColor: brush ? brush.color + '26' : '#ffffff12',
          }}
        />
      )}
    </>
  );
  return {
    layers,
    reuse,
    gesture,
    down,
    move,
    up,
    cancel,
    drawing,
    leave: () => {
      if (ring.current) ring.current.hidden = true;
    },
  };
}
