import { tr } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import { screenToWorld } from '../canvas/canvas-geometry';
import { prepare, mb, type Attachment } from '../lib/attachments';
import type { MediaCardData } from '../types/board';
import type { useHistory } from './useHistory';
type Point = { x: number; y: number };
type Batch = { files: File[]; at?: Point; asFile?: boolean; replace?: Attachment };
export function useAttachments(
  history: ReturnType<typeof useHistory>,
  select: (ids: string[]) => void,
  toast: (s: string) => void,
) {
  const [viewer, view] = useState<MediaCardData>();
  const [warning, warn] = useState<Batch>();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function add(batch: Batch, confirmed = false) {
    const files = batch.files.filter((f) => f.size < 200 * mb);
    if (files.length < batch.files.length) toast(tr("Файлы от 200 МБ не добавлены"));
    if (!files.length) return;
    if (!confirmed && files.some((f) => f.size >= 50 * mb)) {
      warn({ ...batch, files });
      return;
    }
    const { replace, at, asFile } = batch;
    const center = screenToWorld(at?.x ?? innerWidth / 2, at?.y ?? innerHeight / 2, history.current().camera);
    const added: Attachment[] = [];
    for (const file of files) {
      try {
        added.push(await prepare(file, !!asFile, toast));
      } catch {
        toast(tr("Не удалось сохранить файл. Проверь свободное место"));
      }
      if (!mounted.current) return;
    }
    const board = history.current();
    if (!board || !added.length) return;
    if (replace) {
      const old = board.cards.find((c) => c.id === replace.id);
      if (!old || old.locked || !('blobId' in old) || old.blobId !== replace.blobId) return;
      const next = added[0];
      if (old.type === 'media' && next.type === 'media') {
        next.caption = old.caption;
        next.fit = old.fit;
      }
      const card = {
        ...next,
        w: old.w,
        h: old.h,
        collapsed: old.collapsed,
        collapsedH: old.collapsedH,
        x: old.x,
        y: old.y,
        z: old.z,
        id: old.id,
        createdAt: old.createdAt,
        color: old.color,
        tinted: old.tinted,
        fill: old.fill,
        radius: old.radius,
        opacity: old.opacity,
        pinned: old.pinned,
      };
      history.commit({ cards: board.cards.map((c) => (c === old ? card : c)) }, tr("Замена файла"));
      select([card.id]);
      return;
    }
    const cols = Math.ceil(Math.sqrt(added.length)),
      rows = Math.ceil(added.length / cols);
    const stepX = Math.max(...added.map((c) => c.w)) + 20,
      stepY = Math.max(...added.map((c) => c.h)) + 20;
    const z = Math.max(0, ...board.cards.map((c) => c.z)) + 1;
    added.forEach((c, i) => {
      c.x = center.x - c.w / 2 + ((i % cols) - (cols - 1) / 2) * stepX;
      c.y = center.y - c.h / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * stepY;
      c.z = z + i;
      if (!at)
        while (
          board.cards.some(
            (a) =>
              Math.abs(a.x + a.w / 2 - c.x - c.w / 2) < 10 && Math.abs(a.y + a.h / 2 - c.y - c.h / 2) < 10,
          )
        ) {
          c.x += 28;
          c.y += 28;
        }
    });
    history.commit({ cards: [...board.cards, ...added] }, tr("Добавление файлов"));
    select(added.map((c) => c.id));
  }
  function pick(mode: 'media' | 'file' | 'auto' = 'auto', at?: Point, replace?: Attachment) {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = !replace;
    if (mode === 'media') input.accept = 'image/*,video/*';
    input.onchange = () => {
      if (input.files) void add({ files: Array.from(input.files), asFile: mode === 'file', at, replace });
    };
    input.click();
  }
  return { viewer, view, pick, add, warning, warn };
}
