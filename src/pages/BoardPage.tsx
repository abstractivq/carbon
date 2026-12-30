import { tr } from '../i18n';
import { graphMotion, isNode } from '../canvas/graphMotion';
import { keyName } from '../lib/hotkeys';
import { LinkDialog } from '../panels/GraphDialog';
import { usePrefs, prefs } from '../stores/preferences';
import { FileUp } from 'lucide-react';
import { Dialog } from '../components/UI';
import { Lightbox } from '../cards/Attachment';
import { resizeMedia, bytes } from '../lib/attachments';
import '../styles/attachment.css';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import type { Ask } from '../App';
import type { Board, Card } from '../types/board';
import { update } from '../stores/boardStore';
import { useDrawTool } from '../canvas/useDrawTool';
import { TopBar } from '../panels/TopBar';
import { ToolsPanel } from '../panels/ToolsPanel';
import { ContextMenu } from '../cards/ContextMenu';
import { screenToWorld, minimumSize } from '../canvas/canvas-geometry';
import { WorldLayer } from '../canvas/WorldLayer';
import { background, order } from '../lib/appearance';
import { useEditor } from '../hooks/useEditor';
import { useCommands } from '../hooks/useCommands';
import '../styles/tools.css';
import '../styles/draw.css';

const Minimap = lazy(() => import('../canvas/Minimap').then(({ Minimap }) => ({ default: Minimap })));

type Drag = {
  x: number;
  y: number;
  card?: Card;
  size?: string;
  base: Board;
  ids: string[];
  box: boolean;
  started: boolean;
  write: boolean;
  pointer: number;
  draft?: Card[];
  targets?: { x: number[]; y: number[] };
  frame?: number;
  velocity?: { x: number; y: number; time: number; interval: number };
  time: number;
  physics?: ReturnType<typeof graphMotion>;
  camera?: Board['camera'];
};
function snap(start: number, length: number, others: number[], threshold: number) {
  let delta = 0,
    limit = threshold;
  for (const a of [start, start + length / 2, start + length])
    for (const b of others) {
      if (Math.abs(b - a) < limit) {
        delta = b - a;
        limit = Math.abs(delta);
      }
    }
  return delta;
}
export function BoardPage({ board: b, ask, previous }: { board: Board; ask: Ask; previous?: Board }) {
  const [draft, preview] = useState<Card[]>();
  const drag = useRef<Drag | null>(null);
  const grabbed = drag.current?.card;
  const active = draft && grabbed && isNode(grabbed) ? grabbed.id : undefined;
  const lines = active ? b.lines.map(l => l.fromCardId === active || l.toCardId === active
    ? { ...l, color: '#b6a1ed', opacity: 0.9 } : l) : b.lines;
  const ed = useEditor(draft ? { ...b, cards: draft, lines } : b);
  const minimap = usePrefs((p) => p.minimap);
  const keys = usePrefs(p => p.hotkeys);
  const hint = usePrefs((p) => p.hint);
  const [dropping, drop] = useState(false);
  const { viewer, view, add, warning, warn } = ed.attachments;
  useEffect(() => {
    function over(e: DragEvent) {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (!document.querySelector('dialog')) drop(true);
    }
    function leave(e: DragEvent) {
      if (!e.relatedTarget) drop(false);
    }
    function upload(e: DragEvent) {
      drop(false);
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (document.querySelector('dialog')) return;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      void add({ files: Array.from(e.dataTransfer.files), at: { x: e.clientX, y: e.clientY } });
    }
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', upload);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', upload);
    };
  }, [add]);
  const { current, commit } = ed.history;
  const [hand, hold] = useState(false),
    [moving, move] = useState(false);
  const [box, setBox] = useState<React.CSSProperties>();
  const surface = useRef<HTMLDivElement>(null);
  const settling = useRef(0);
  useEffect(() => {
    function stop() {
      if (!settling.current) return;
      cancelAnimationFrame(settling.current);
      settling.current = 0;
      ed.history.endGroup();
    }
    window.addEventListener('pointerdown', stop, true);
    window.addEventListener('keydown', stop, true);
    return () => {
      stop();
      window.removeEventListener('pointerdown', stop, true);
      window.removeEventListener('keydown', stop, true);
    };
  }, []);
  const ink = useDrawTool(ed, hand);
  useLayoutEffect(() => {
    const world = surface.current?.querySelector<HTMLElement>('.hc-world');
    ed.renderCamera.current = (next) => {
      if (!world || minimap || ed.ids.length || ed.drawing || next.background.kind === 'noise' ||
          next.strokes.length < 100 || next.cards !== b.cards) return false;
      const { x, y, zoom } = next.camera;
      const old = b.camera, scale = zoom / old.zoom;
      // Оставляем запас до границы видимой области WorldLayer.
      const dx = x - old.x * scale, dy = y - old.y * scale;
      if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dx + (scale - 1) * innerWidth),
          Math.abs(dy + (scale - 1) * innerHeight)) > 100 ||
          !ink.reuse(next, true)) return false;
      world.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + zoom + ')';
      return true;
    };
  });
  useEffect(
    () => () => {
      if (drag.current?.frame !== undefined) cancelAnimationFrame(drag.current.frame);
    },
    [],
  );
  useCommands(ed, hold);
  useEffect(() => {
    const el = surface.current!;
    function wheel(e: WheelEvent) {
      const target = e.target as HTMLElement;
      if (target.closest('input,textarea')) return;
      const list = target.closest('.hc-list');
      if (list && list.scrollHeight > list.clientHeight && !e.ctrlKey) return;
      e.preventDefault();
      if (drag.current || ink.gesture.current) return;
      ed.setCaret(undefined);
      const { wheelPan, cursor, speed } = prefs();
      if (wheelPan && !e.ctrlKey && !e.metaKey) {
        ed.stopZoom();
        const board = current(),
          c = board.camera;
        update(
          {
            ...board,
            camera: {
              ...c,
              x: c.x - e.deltaX - (e.shiftKey ? e.deltaY : 0),
              y: c.y - (e.shiftKey ? 0 : e.deltaY),
            },
          },
          true,
        );
      } else
        ed.wheelZoom(
          cursor ? e.clientX : innerWidth / 2,
          cursor ? e.clientY : innerHeight / 2,
          Math.exp(-speed * e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)),
        );
    }
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [current]);
  function down(e: PointerEvent<HTMLDivElement>) {
    const t = e.target as HTMLElement;
    ed.close();
    ed.stopZoom();
    if (drag.current || ink.down(e) || e.button > 1) return;
    const pan = hand || e.button === 1;
    const el = t.closest<HTMLElement>('[data-card]');
    if (!pan && t.closest('input,textarea,button,a,video[controls],.hc-play-area.playing,[data-grip]'))
      return;
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const base = current(),
      card = pan ? undefined : base.cards.find((a) => a.id === el?.dataset.card);
    const box = !pan && e.shiftKey && !card;
    let ids = ed.ids;
    if (!pan) {
      if (card && e.shiftKey && !t.closest('.hc-size')) {
        ed.choose(ids.includes(card.id) ? ids.filter((i) => i !== card.id) : [...ids, card.id]);
        return;
      }
      ids = card ? (ids.includes(card.id) ? ids : [card.id]) : [];
      ed.choose(ids);
    }
    drag.current = {
      base,
      x: e.clientX,
      y: e.clientY,
      card,
      size: t.closest<HTMLElement>('.hc-size')?.dataset.dir,
      started: false,
      write: ed.tool === 'text' && !pan && !box && !card,
      ids,
      box,
      pointer: e.pointerId,
      time: e.timeStamp,
    };
    t.setPointerCapture(e.pointerId);
  }
  function onMove(e: PointerEvent<HTMLDivElement>) {
    ed.pointer.current = { x: e.clientX, y: e.clientY };
    if (ink.move(e)) return;
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer || !e.buttons) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!d.started && Math.hypot(dx, dy) < 3) return;
    const c = d.card,
      cam = d.base.camera;
    if (c?.locked) {
      ed.toast(tr("Карточка заблокирована"));
      finish();
      return;
    }
    if (!d.started && c && isNode(c) && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      d.physics = graphMotion(d.base, new Set(d.ids));
    d.started = true;
    if (d.box) {
      const left = Math.min(e.clientX, d.x),
        top = Math.min(e.clientY, d.y);
      setBox({ left, top, width: Math.abs(dx), height: Math.abs(dy) });
      const p = screenToWorld(left, top, cam),
        q = screenToWorld(left + Math.abs(dx), top + Math.abs(dy), cam);
      ed.choose(
        d.base.cards
          .filter((a) => a.x + a.w >= p.x && a.x <= q.x && a.y + a.h >= p.y && a.y <= q.y)
          .map((a) => a.id),
      );
      return;
    }
    if (!c) {
      move(true);
      const dt = Math.max(4, e.timeStamp - (d.velocity?.time ?? d.time));
      const a = d.velocity ? 1 - Math.exp(-dt / 32) : 1;
      d.velocity = {
        interval: Math.min(42, dt),
        x: (1 - a) * (d.velocity?.x ?? 0) + a * (cam.x + dx - (d.camera ?? cam).x) / dt,
        y: (1 - a) * (d.velocity?.y ?? 0) + a * (cam.y + dy - (d.camera ?? cam).y) / dt,
        time: e.timeStamp,
      };
      d.camera = { ...cam, x: cam.x + dx, y: cam.y + dy };
      d.frame ??= requestAnimationFrame(() => {
        d.frame = undefined;
        if (d.camera) ed.moveCamera(d.camera);
      });
      return;
    }
    let x = dx / cam.zoom,
      y = dy / cam.zoom;
    if (d.size && !c.collapsed) {
      const left = d.size.includes('w'),
        top = d.size.includes('n');
      if (left) x = -x;
      if (top) y = -y;
      const { minW, minH } = minimumSize(c);
      const { w, h } =
        c.type === 'media' && !e.shiftKey
          ? resizeMedia(c, x, y)
          : {
              w: Math.min(4000, Math.max(minW, Math.round(c.w + x))),
              h: Math.min(4000, Math.max(minH, Math.round(c.h + y))),
            };
      d.draft = d.base.cards.map((a) =>
        a === c
          ? { ...c, w, h, x: left ? c.x + c.w - w : c.x, y: top ? c.y + c.h - h : c.y, updatedAt: Date.now() }
          : a,
      );
      preview(d.draft);
      return;
    }
    if (ed.grid && !isNode(c)) {
      x = Math.round((c.x + x) / 8) * 8 - c.x;
      y = Math.round((c.y + y) / 8) * 8 - c.y;
    }
    if (ed.magnet && !isNode(c) && !e.altKey) {
      if (!d.targets) {
        const rest = d.base.cards.filter((a) => !d.ids.includes(a.id));
        d.targets = {
          x: rest.flatMap((a) => [a.x, a.x + a.w / 2, a.x + a.w]),
          y: rest.flatMap((a) => [a.y, a.y + a.h / 2, a.y + a.h]),
        };
      }
      x += snap(c.x + x, c.w, d.targets.x, 6 / cam.zoom);
      y += snap(c.y + y, c.h, d.targets.y, 6 / cam.zoom);
    }
    const group = d.base.cards.filter((a) => d.ids.includes(a.id) && !a.locked).sort(order);
    const z = Math.max(0, ...d.base.cards.map((a) => a.z)) + 1;
    const cards = d.base.cards.map((a, index) => {
      const i = group.indexOf(a);
      return i < 0 ? (d.draft?.[index] ?? a) : { ...a, x: a.x + x, y: a.y + y, z: z + i, updatedAt: Date.now() };
    });
    d.draft = cards;
    if (!d.physics) preview(cards);
    else if (d.frame === undefined) {
      d.time = performance.now();
      const tick = (now: number) => {
        if (!d.draft || !d.physics || drag.current !== d) return;
        const state = d.physics(d.draft, Math.max(1, now - d.time));
        d.time = now;
        d.draft = state.cards;
        preview(state.cards);
        d.frame = state.moving ? requestAnimationFrame(tick) : undefined;
      };
      d.frame = requestAnimationFrame(tick);
    }
  }
  function finish() {
    if (!drag.current) return;
    const d = drag.current;
    drag.current = null;
    if (d.frame !== undefined) {
      cancelAnimationFrame(d.frame);
    }
    if (d.camera) ed.moveCamera(d.camera, true);
    if (d.draft) {
      const changed = new Map(d.draft.filter((card, i) => card !== d.base.cards[i]).map((c) => [c.id, c]));
      const cards = current().cards.map((c) => {
        const pos = changed.get(c.id);
        if (!pos || c.locked) return c;
        return { ...c, x: pos.x, y: pos.y, w: pos.w, h: pos.h, z: pos.z, updatedAt: pos.updatedAt };
      });
      commit({ cards }, d.size ? tr("Размер") : tr("Перемещение"), d.physics ? 'gesture-graph' : undefined);
      if (d.physics) {
        const simulate = d.physics;
        const start = performance.now();
        let last = start, expected = cards;
        const settle = (now: number) => {
          if (current()?.cards !== expected) return;
          const state = simulate(expected, Math.max(1, now - last), true);
          last = now;
          expected = state.cards;
          commit({ cards: expected }, tr("Перемещение"), 'gesture-graph');
          if (state.moving && now - start < 2100) settling.current = requestAnimationFrame(settle);
          else {
            settling.current = 0;
            ed.history.endGroup();
          }
        };
        settling.current = requestAnimationFrame(settle);
      }
      preview(undefined);
    }
    move(false);
    setBox(undefined);
    if (!d.physics) ed.history.endGroup();
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (ink.up(e)) return;
    const d = drag.current;
    if (d?.write && !d.started && d.pointer === e.pointerId) ed.place(e.clientX, e.clientY);
    finish();
    if (d?.camera && d.velocity && prefs().inertia && e.timeStamp - d.velocity.time < 75)
      ed.coast(d.camera, d.velocity.x, d.velocity.y,
        Math.hypot(d.camera.x - d.base.camera.x, d.camera.y - d.base.camera.y),
        Math.max(0, e.timeStamp - d.velocity.time - d.velocity.interval));
  }
  const cam = b.camera;
  return (
    <>
      <div
        ref={surface}
        data-background={b.background.bg.toLowerCase()}
        className={
          'hc-surface' +
          (b.cards.length >= 80 || b.strokes.length >= 100 ? ' hc-busy-board' : '') +
          (ed.tool === 'text' ? ' hc-type' : ink.drawing ? ' hc-drawing' : '') +
          (active ? ' hc-node-drag' : '') +
          (hand ? ' hc-hand' : '') +
          (moving ? ' hc-moving' : '')
        }
        style={
          b.background.kind === 'noise'
            ? background(b.background, cam.zoom, cam.x, cam.y)
            : { background: b.background.bg }
        }
        onPointerDown={down}
        onPointerMove={onMove}
        onLostPointerCapture={() => {
          if (ink.gesture.current) ink.cancel();
          finish();
        }}
        onPointerLeave={ink.leave}
        onPointerCancel={() => {
          ink.cancel();
          finish();
        }}
        onPointerUp={up}
        onContextMenu={(e) => {
          if (!(e.target as HTMLElement).closest('input,textarea')) e.preventDefault();
        }}
      >
        {ink.layers}
        <WorldLayer ed={ed} />
        {box && <div className="hc-box" style={box} />}
        {hint &&
          !b.cards.length &&
          !b.strokes.length &&
          !b.lines.length &&
          !ed.caret &&
          ed.tool === 'cursor' && <div className="hc-hint">
            {(['text', 'note', 'checklist', 'graph'] as const).map((action, i) => {
              const key = keyName(action, keys);
              return key && <span key={action}><kbd>{key}</kbd> {[tr("Текст"), tr("Заметка"), tr("Чеклист"), tr("Граф")][i]}</span>;
            })}
            <span><kbd>{tr("ПКМ")}</kbd> {ed.settings.line.arrow ? tr("Стрелка") : tr("Линия")}</span>
          </div>}
      </div>
      {minimap && (
        <Suspense fallback={null}>
          <Minimap ed={ed} />
        </Suspense>
      )}
      <TopBar ed={ed} ask={ask} previous={previous} />
      <ToolsPanel ed={ed} />
      {ed.link && <LinkDialog ed={ed} link={ed.link} />}
      {ed.context && <ContextMenu ed={ed} point={ed.context} />}
      {dropping && (
        <div className="hc-drop">
          <span>
            <FileUp size={18} />
            {tr("Отпусти, чтобы добавить на холст")}
          </span>
        </div>
      )}
      {viewer && <Lightbox card={viewer} close={() => view(undefined)} />}
      {warning && (
        <Dialog title={tr("Добавить большие файлы?")} close={() => warn(undefined)}>
          <p>{tr("Они займут")} {bytes(warning.files.reduce((n, f) => n + f.size, 0))} {tr("на этом устройстве.")}</p>
          <footer>
            <button onClick={() => warn(undefined)}>{tr("Отмена")}</button>
            <button
              className="hc-confirm"
              onClick={() => {
                warn(undefined);
                void add(warning, true);
              }}
            >
              {tr("Добавить")}
            </button>
          </footer>
        </Dialog>
      )}
      {ed.message && (
        <div role="status" className="hc-toast hc-notice">
          {ed.message.text}
          {ed.message.action && <button onClick={ed.message.action}>{tr("Отменить")}</button>}
        </div>
      )}
    </>
  );
}
