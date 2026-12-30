import { tr } from '../i18n';
import { isNode } from '../canvas/graphMotion';
import { asNode, node, branch } from '../lib/graph';
import { usePrefs, changePrefs } from '../stores/preferences';
import { useAttachments } from './useAttachments';
import { useState, useRef, useEffect } from 'react';
import { useTools, type Tool } from './useTools';
import { labelSize } from '../lib/labels';
import { useHistory } from './useHistory';
import type { Camera, Board, Card, TextCardData } from '../types/board';
import { note, id } from '../db/seed';
import { copyCard, validCards } from '../lib/export';
import { order } from '../lib/appearance';
import { update } from '../stores/boardStore';
import { screenToWorld, zoomAt, fit } from '../canvas/canvas-geometry';
export type Tab = "Создать" | "Рисовать" | "Карточка" | "Вид";
export type Context = { x: number; y: number; card?: Card };
export type Editor = ReturnType<typeof useEditor>;
type Patch = Partial<Omit<TextCardData, 'type' | 'id'>>;
let buffer = '';
const top = (cards: Card[]) => Math.max(0, ...cards.map((c) => c.z)) + 1;
export const item = () => ({ id: id(), text: '', done: false });
export function useEditor(b: Board, readOnly = false) {
  const drawing = useTools();
  const [caret, setCaret] = useState<TextCardData>();
  function activate(tool: Tool) {
    setCaret(undefined);
    drawing.setTool(tool);
    if (tool !== 'cursor' && tool !== 'text') setTab("Рисовать");
    if (tool === 'text') setTab("Создать");
    close();
  }
  function place(x: number, y: number, initial = '') {
    activate('cursor');
    choose([]);
    setCaret(labelSize({ ...draft(screenToWorld(x, y, current().camera)), text: initial }));
  }
  const pointer = useRef<{ x: number; y: number } | null>(null);
  function draft(at: { x: number; y: number }) {
    return labelSize({ ...note(at.x, at.y, top(current().cards), 'gray', '', ''), free: true, fontSize: 22 });
  }
  function write(text: string, at?: { x: number; y: number }, links?: TextCardData['links']) {
    const start = at ? draft(at) : caret;
    if (!start || !text) return;
    const board = current();
    const label = labelSize({ ...start, text, links });
    const c = links && /^\[\[[^\]\n]+\]\]$/.test(text) ? asNode(label, start.x, start.y) : label;
    activate('cursor');
    choose([c.id], 'text');
    commit({ cards: [...board.cards, c] }, tr("Текст на холсте"), 'free' + c.id);
  }
  const history = useHistory(b.id);
  const { commit, current, endGroup } = history;
  const [ids, select] = useState<string[]>([]),
    [field, setField] = useState('');
  const [menu, open] = useState(''),
    [context, popup] = useState<Context>();
  const [tab, setTab] = useState<Tab>("Создать"),
    [panel, expand] = useState(false);
  const magnet = usePrefs((p) => p.magnet),
    grid = usePrefs((p) => p.grid);
  const setMagnet = (magnet: boolean) => changePrefs({ magnet }),
    setGrid = (grid: boolean) => changePrefs({ grid });
  const [message, notify] = useState<{ text: string; action?: () => void }>();
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  function toast(text: string, action?: () => void) {
    clearTimeout(timer.current);
    notify({ text, action });
    timer.current = window.setTimeout(() => notify(undefined), action ? 5000 : 3000);
  }
  function close() {
    open('');
    popup(undefined);
  }
  function edit(f = '') {
    endGroup();
    setField(f);
  }
  function choose(next: string[], f = '') {
    select(next);
    edit(f);
    if (drawing.tool !== 'cursor' && drawing.tool !== 'text' && !f) return;
    if (next.length) setTab("Карточка");
    else if (tab === "Карточка") setTab("Создать");
  }
  const selected = b.cards.filter((c) => ids.includes(c.id));
  const renderCamera = useRef<(board: Board) => boolean>(() => false);
  const previewCamera = useRef<Camera | null>(null);
  const settleCamera = useRef(0);
  function flushCamera() {
    if (!previewCamera.current) return;
    clearTimeout(settleCamera.current);
    const camera = previewCamera.current;
    previewCamera.current = null;
    const board = current();
    if (camera && board) update({ ...board, camera }, true);
  }
  function moveCamera(camera: Camera, final = false) {
    const next = { ...current(), camera };
    clearTimeout(settleCamera.current);
    if (!final && renderCamera.current(next)) {
      previewCamera.current = camera;
      settleCamera.current = window.setTimeout(flushCamera, 90);
    } else {
      previewCamera.current = null;
      update(next, true);
    }
  }
  const motion = useRef<{ frame: number; target: Camera; coast: boolean } | null>(null);
  function stopZoom(flush = true) {
    if (flush) flushCamera();
    if (motion.current) cancelAnimationFrame(motion.current.frame);
    motion.current = null;
  }
  useEffect(() => {
    if (readOnly) return;
    const interrupt = () => stopZoom();
    window.addEventListener('keydown', interrupt, true);
    window.addEventListener('pointerdown', interrupt, true);
    window.addEventListener('beforeunload', flushCamera, true);
    document.addEventListener('visibilitychange', flushCamera, true);
    return () => {
      stopZoom();
      window.removeEventListener('keydown', interrupt, true);
      window.removeEventListener('pointerdown', interrupt, true);
      window.removeEventListener('beforeunload', flushCamera, true);
      document.removeEventListener('visibilitychange', flushCamera, true);
    };
  }, []);
  function glide(target: Camera, duration: number, coast = false) {
    stopZoom(false);
    const start = previewCamera.current ?? current().camera;
    const began = performance.now();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function step(time: number) {
      const board = current();
      if (!board) return;
      const t = reduced ? 1 : Math.min(1, Math.max(0, (time - began) / duration));
      const weight = coast ? (1 - Math.exp(-5 * t)) / (1 - Math.exp(-5)) : 1 - (1 - t) ** 3;
      const zoom = start.zoom * (target.zoom / start.zoom) ** weight;
      const f =
        Math.abs(start.zoom - target.zoom) < 1e-10
          ? weight
          : (zoom - start.zoom) / (target.zoom - start.zoom);
      const camera =
        t >= 1
          ? target
          : { zoom, x: start.x + (target.x - start.x) * f, y: start.y + (target.y - start.y) * f };
      motion.current = t >= 1 ? null : { target, coast, frame: requestAnimationFrame(step) };
      moveCamera(camera, !reduced && t === 1);
    }
    if (reduced) step(began);
    else motion.current = { target, coast, frame: requestAnimationFrame(step) };
  }
  function coast(camera: Camera, vx: number, vy: number, travel: number, pause: number) {
    const speed = Math.hypot(vx, vy);
    if (speed < 0.075 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const distance = Math.min(37, travel * 0.115, speed * 25.3) * 0.95 * Math.max(0, 1 - pause / 40);
    if (distance < 1) return;
    const duration = 720;
    glide({ ...camera, x: camera.x + distance * vx / speed, y: camera.y + distance * vy / speed }, duration, true);
  }
  function wheelZoom(x: number, y: number, factor: number) {
    if (motion.current?.coast) stopZoom();
    const cam = motion.current?.target ?? previewCamera.current ?? current().camera;
    glide(zoomAt(cam, x, y, cam.zoom * factor), 100);
  }
  function focusCard(c: Card) {
    const zoom = Math.max(
      0.1,
      Math.min(1.3, (innerWidth * 0.65) / c.w, (innerHeight * 0.65) / c.h),
    );
    choose([c.id]);
    glide({ zoom, x: innerWidth / 2 - (c.x + c.w / 2) * zoom, y: innerHeight / 2 - (c.y + c.h / 2) * zoom }, 200);
  }
  function zoom(n: number) {
    const board = current();
    glide(
      n ? zoomAt(board.camera, innerWidth / 2, innerHeight / 2, n) : fit(board, panel),
      195,
    );
  }
  function insertedIds(cards: Card[]) {
    return cards.length > 1 && cards.every(isNode) ? [] : cards.map(c => c.id);
  }
  function travel(redo = false) {
    const before = current();
    history.travel(redo);
    close();
    notify(undefined);
    const added = current().cards.filter((c) => !before.cards.some((a) => a.id === c.id));
    choose(
      added.length ? insertedIds(added) : ids.filter((i) => current().cards.some((c) => c.id === i)),
    );
  }
  const [link, setLink] = useState<{
    source?: TextCardData; start: number; end: number; at: { x: number; y: number };
  }>();
  function requestLink(card?: TextCardData, point?: Context) {
    const input = document.activeElement;
    const editing = input instanceof HTMLTextAreaElement && input.closest('[data-card]');
    const source = card ?? (!point && selected.length === 1 && selected[0].type === 'text' ? selected[0] : undefined);
    if (source?.locked) return toast(tr("Карточка заблокирована"));
    const inText = editing && source && editing.getAttribute('data-card') === source.id;
    const start = inText ? input.selectionStart : source?.text.length ?? 0;
    const end = inText ? input.selectionEnd : start;
    const at = screenToWorld(point?.x ?? innerWidth / 2, point?.y ?? innerHeight / 2, current().camera);
    setLink({ source, start, end, at });
    close();
  }
  function insertLink(target: Board, caption: string) {
    if (!link) return;
    const { source, start, end, at } = link;
    const board = current();
    activate('cursor');
    choose([]);
    setLink(undefined);
    if (source?.graphNode) {
      const child = node(target, source.x + source.w / 2 + 245, source.y + 10, top(board.cards));
      while (board.cards.some(c => Math.abs(c.x - child.x) < 185 && Math.abs(c.y - child.y) < 60))
        child.y += 85;
      commit({ cards: [...board.cards, child], lines: [...board.lines, branch(source, child)] }, tr("Ветка графа"));
      return;
    }
    const card = source ?? draft(at);
    const links = { ...card.links };
    const captions = { ...card.captions };
    let key = (caption || target.title).replaceAll(']', '］').replaceAll('\n', ' ');
    while (Object.hasOwn(links, key) && (links[key] !== target.id || (captions[key] ?? '') !== caption)) key += ' ·';
    const prefix = card.text.slice(0, start);
    const space = start === end && prefix && !/\s$/.test(prefix) ? ' ' : '';
    const text = prefix + space + '[[' + key + ']]' + card.text.slice(end);
    const next = { ...card, text, links: { ...links, [key]: target.id },
      captions: caption ? { ...captions, [key]: caption } : captions };
    if (source) change(next, tr("Ссылка на доску"));
    else commit({ cards: [...board.cards, asNode(next, at.x, at.y)] }, tr("Ссылка на доску"));
  }
  function addGraph(targets: Board[]) {
    if (!targets.length) return;
    const board = current();
    const center = screenToWorld(innerWidth / 2, innerHeight / 2, board.camera);
    const occupied = board.cards.filter(c => c.type === 'text' && c.graphNode);
    const z = top(board.cards);
    let i = 0;
    const nodes = targets.map((target, index) => {
      const card = node(target, center.x, center.y, z + index, target.id === board.id);
      while (occupied.some(c => Math.hypot(c.x - card.x, c.y - card.y) < 185)) {
        const radius = 215 * Math.sqrt(1 + i / 4);
        card.x = center.x - card.w / 2 + radius * Math.cos(i * 2.4);
        card.y = center.y - 10 + radius * Math.sin(i * 2.4);
        i++;
      }
      occupied.push(card);
      return card;
    });
    activate('cursor');
    expand(false);
    choose(insertedIds(nodes));
    commit({ cards: [...board.cards, ...nodes] }, nodes.length === 1 ? tr("Узел графа") : tr("Узлы графа"));
  }
  function add(check = false, at?: Context, text = '', tasks?: string[]) {
    activate('cursor');
    const board = current();
    const p = screenToWorld(at?.x ?? innerWidth / 2, at?.y ?? innerHeight / 2, board.camera);
    const w = check ? 290 : 260,
      h = check ? 230 : 150;
    const c = note(
      p.x - w / 2,
      p.y - h / 2,
      top(board.cards),
      'gray',
      check ? tr("Список задач") : '',
      text,
      w,
      h,
    );
    for (
      let i = 0;
      !at && i < 5 && board.cards.some((a) => Math.abs(a.x - c.x) < 2 && Math.abs(a.y - c.y) < 2);
      i++
    ) {
      c.x += 24;
      c.y += 24;
    }
    const first = item();
    const card: Card = check ? { ...c, type: 'checklist', items: tasks?.map(text => ({ ...item(), text })) ?? [first] } : c;
    commit({ cards: [...board.cards, card] }, check ? tr("Новый чеклист") : tr("Новая заметка"));
    choose([c.id], tasks ? '' : check ? first.id : text ? '' : 'text');
    close();
  }
  function modify(target: string[], fn: (c: Card) => Card, label: string, key?: string, unlock = false) {
    let changed = false;
    const cards = current().cards.map((c) => {
      if (!target.includes(c.id) || (c.locked && !unlock)) return c;
      const next = fn(c);
      if (next === c) return c;
      changed = true;
      return { ...(next.type === 'text' && next.free ? labelSize(next) : next), updatedAt: Date.now() };
    });
    if (changed) commit({ cards }, label, key);
    else if (target.length) toast(tr("Карточка заблокирована"));
  }
  function patch(values: Patch, label = tr("Оформление"), key?: string) {
    modify(ids, (c) => ({ ...c, ...values }), label, key);
  }
  function change(c: Card, label: string, key?: string) {
    modify([c.id], () => c, label, key);
  }
  function remove(target = ids) {
    const board = current(),
      deleted = board.cards.filter((c) => target.includes(c.id) && !c.locked);
    if (!deleted.length) {
      if (target.length) toast(tr("Карточка заблокирована"));
      return;
    }
    const gone = new Set(deleted.map((c) => c.id));
    commit(
      {
        cards: board.cards.filter((c) => !gone.has(c.id)),
        lines: board.lines.filter((l) => !gone.has(l.fromCardId || '') && !gone.has(l.toCardId || '')),
      },
      tr("Удаление"),
    );
    choose([]);
    close();
    const entry = history.past.at(-1);
    toast(deleted.length === 1 ? tr("Карточка удалена") : (tr("Удалено карточек:") + " ") + deleted.length, () => {
      if (history.past.at(-1) === entry) travel();
      else {
        const now = current();
        const restored = board.lines.filter(
          (l) =>
            !now.lines.some((n) => n.id === l.id) &&
            (gone.has(l.fromCardId || '') || gone.has(l.toCardId || '')),
        );
        commit({ cards: [...now.cards, ...deleted], lines: [...now.lines, ...restored] }, tr("Восстановление"));
      }
      notify(undefined);
    });
  }
  function toggle(action: 'locked' | 'collapsed' | 'pinned', target = ids) {
    const list = current().cards.filter((c) => target.includes(c.id));
    const on = !list.filter((c) => !c.locked || action === 'locked').every((c) => c[action]);
    let z = top(current().cards);
    modify(
      target,
      (c) => {
        if (c[action] === on) return c;
        if (action === 'collapsed' && c.type === 'text' && c.free) return c;
        if (action === 'collapsed')
          return {
            ...c,
            collapsed: on,
            h: on ? 44 : Math.max(c.type === 'checklist' ? 120 : 80, c.collapsedH),
            collapsedH: on ? c.h : c.collapsedH,
          };
        if (action === 'pinned') return { ...c, pinned: on, z: on ? z++ : c.z };
        return { ...c, locked: on };
      },
      { locked: tr("Блокировка"), collapsed: tr("Сворачивание"), pinned: tr("Закрепление") }[action],
      undefined,
      action === 'locked',
    );
    edit();
  }
  function layer(up: boolean) {
    const all = current().cards,
      sorted = selected.slice().sort(order);
    const base = up ? top(all) : Math.min(...all.map((c) => c.z)) - sorted.length;
    modify(ids, (c) => ({ ...c, z: base + sorted.findIndex((a) => a.id === c.id) }), tr("Порядок карточек"));
  }
  function insert(source: Card[], at?: Context, duplicate = false) {
    if (!source.length) return;
    const board = current();
    const p = screenToWorld(at?.x ?? innerWidth / 2, at?.y ?? innerHeight / 2, board.camera);
    const center = at || !source.some((c) => board.cards.some((a) => a.id === c.id));
    const x = center
      ? p.x - (Math.min(...source.map((c) => c.x)) + Math.max(...source.map((c) => c.x + c.w))) / 2
      : 24;
    const y = center
      ? p.y - (Math.min(...source.map((c) => c.y)) + Math.max(...source.map((c) => c.y + c.h))) / 2
      : 24;
    const z = top(board.cards);
    const copies = source
      .slice()
      .sort(order)
      .map((c, i) => ({ ...copyCard(c), x: c.x + x, y: c.y + y, z: z + i }));
    commit({ cards: [...board.cards, ...copies] }, duplicate ? tr("Дублирование") : tr("Вставка"));
    choose(copies.map((c) => c.id));
  }
  function copy(e?: ClipboardEvent) {
    if (!selected.length) return;
    buffer = JSON.stringify({ hcCards: selected });
    if (e) {
      e.preventDefault();
      e.clipboardData?.setData('text/plain', buffer);
    } else void navigator.clipboard?.writeText(buffer).catch(() => {});
    toast(tr("Скопировано"));
  }
  function paste(text = buffer, at?: Context) {
    if (!text) return;
    if (text.startsWith('{"hcCards"')) {
      try {
        const cards: unknown = JSON.parse(text).hcCards;
        if (validCards(cards)) {
          insert(cards, at);
          return;
        }
      } catch {}
      toast(tr("Не удалось прочитать карточки"));
      return;
    }
    add(false, at, text);
  }
  function editCard(c: Card) {
    activate('cursor');
    if (c.locked) {
      toast(tr("Карточка заблокирована"));
      return;
    }
    if (c.type === 'media' || c.type === 'file') {
      if (c.collapsed) toggle('collapsed', [c.id]);
      choose([c.id], c.type === 'file' ? 'name' : 'caption');
      return;
    }
    if (c.type === 'checklist') {
      const next = item();
      change(
        { ...c, collapsed: false, h: c.collapsed ? c.collapsedH : c.h, items: [...c.items, next] },
        tr("Добавление пункта"),
      );
      choose([c.id], next.id);
    } else choose([c.id], c.collapsed ? 'title' : 'text');
  }
  const attachments = useAttachments(
    history,
    (next) => {
      activate('cursor');
      choose(next);
    },
    toast,
  );
  return {
    attachments,
    readOnly,
    b,
    history,
    ...drawing,
    drawing: drawing.tool !== 'text' && drawing.tool !== 'cursor',
    activate,
    place,
    write,
    caret,
    setCaret,
    pointer,
    canPaste: !!buffer,
    ids,
    selected,
    field,
    edit,
    choose,
    menu,
    open,
    context,
    popup,
    tab,
    setTab,
    panel,
    expand,
    magnet,
    setMagnet,
    grid,
    setGrid,
    message,
    toast,
    close,
    zoom,
    stopZoom,
    renderCamera, moveCamera,
    coast, wheelZoom,
    focusCard,
    travel,
    add,
    addGraph,
    link, setLink, requestLink, insertLink,
    modify,
    patch,
    change,
    remove,
    toggle,
    layer,
    insert,
    copy,
    paste,
    editCard,
  };
}
