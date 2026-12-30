import { localError, tr } from '../i18n';
import { fit } from '../canvas/canvas-geometry';
import { create } from 'zustand';
import { liveQuery } from 'dexie';
import { db } from '../db/db';
import { id } from '../db/seed';
import { snapshot } from '../db/guides';
import { renderBoardPreview } from '../lib/preview';

import { newBoard, validateBoard } from '../lib/export';
import { useBoards, update, save } from './boardStore';
import type { Board, Publication, Comment, Profile } from '../types/board';
type Notice = { text: string; action?: () => void; label: string };
type Modal = { board: Board; publication?: Publication; mode: 'publish' | 'edit' | 'remove' };
export const useGuides = create<{ list: Publication[]; modal?: Modal; notice?: Notice }>(() => ({
  list: [],
}));
let timer = 0;
export function notify(text: string, action?: () => void, label = tr("Отменить")) {
  clearTimeout(timer);
  useGuides.setState({ notice: { text, action, label } });
  timer = window.setTimeout(() => useGuides.setState({ notice: undefined }), action ? 5000 : 3000);
}
export function failure() {
  notify(tr("Не удалось сохранить изменения. Проверь место на устройстве."));
}
const shared = () => db.publications.where('id').startsWith('shared-');
async function request(method: string, key = '', body?: unknown) {
  const res = await fetch('/api/boards/' + encodeURIComponent(key), {
    method, headers: { 'X-Notes-Market': '1' }, body: JSON.stringify(body),
  });
  const result = await res.json();
  if (!res.ok) throw Error(localError(String(result)));
  return result;
}
let generation = 0;
export async function refreshGuides() {
  const current = ++generation;
  try {
    const rows: Publication[] = await request('GET');
    if (!Array.isArray(rows) || current !== generation) return;
    await db.transaction('rw', db.publications, async () => {
      const previous = new Map((await shared().toArray()).map(p => [p.id, p]));
      for (const row of rows) {
        const old = previous.get(row.id);
        previous.delete(row.id);
        if (old?.updatedAt === row.updatedAt && old.isMine === row.isMine) continue;
        const board = { ...row.snapshot, id: row.id, isFavorite: false };
        let previewDataUrl;
        try {
          validateBoard(board);
          previewDataUrl = renderBoardPreview(board) || '';
        } catch { continue; }
        await db.publications.put({ ...row, previewDataUrl, authorName: tr("Аноним"), authorAvatar: '',
          liked: old?.liked ?? false, savesCount: old?.savesCount ?? 0, commentsCount: old?.commentsCount ?? 0 });
      }
      await db.publications.bulkDelete([...previous.keys()]);
    });
  } catch {
    if (location.hash.startsWith('#/guides')) notify(tr("Библиотека недоступна. Показаны сохранённые данные"));
  }
}
export async function connectGuides() {
  useGuides.setState({ list: await shared().toArray() });
  liveQuery(() => shared().toArray()).subscribe({
    next: (list) => useGuides.setState({ list }),
    error: failure,
  });
  void refreshGuides();
}
export function present(board: Board, mode: Modal['mode'] = 'publish') {
  const publication = useGuides.getState().list.find((p) => p.sourceBoardId === board.id);
  useGuides.setState({ modal: { board, publication, mode } });
}
export function dismiss() {
  useGuides.setState({ modal: undefined });
}
async function author() {
  const profile = (await db.meta.get('profile'))?.value as Profile | undefined;
  return { authorName: profile?.name || tr("Аноним"), authorAvatar: profile?.avatarEmoji || '' };
}
export async function publish(
  { board, publication: p, mode }: Modal,
  title: string,
  description: string,
  tags: string[],
) {
  await request('POST', p?.id, { title, description, tags, sourceBoardId: board.id,
    snapshot: mode === 'edit' && p ? p.snapshot : snapshot(board) });
  await refreshGuides();
  notify(
    p ? tr("Публикация обновлена") : tr("Опубликовано в библиотеке"),
    () => {
      location.hash = '#/guides';
    },
    tr("В библиотеку"),
  );
}
export async function removePublication(publicationId: string) {
  await request('DELETE', publicationId);
  generation++;
  await db.transaction('rw', db.comments, db.publications, async () => {
    await db.comments.where('publicationId').equals(publicationId).delete();
    await db.publications.delete(publicationId);
  });
}
export function like(p: Publication) {
  db.publications
    .update(p.id, { liked: !p.liked })
    .then(() => {
      if (p.liked)
        notify(tr("Публикация убрана из избранного"), () => {
          db.publications.update(p.id, { liked: true }).catch(failure);
        });
    })
    .catch(failure);
}
export function star(board: Board) {
  function mark(on: boolean) {
    const b = useBoards.getState().boards.find((b) => b.id === board.id);
    if (b) {
      update({ ...b, isFavorite: on }, true);
      void save();
    }
  }
  mark(!board.isFavorite);
  if (board.isFavorite) notify(tr("Доска убрана из избранного"), () => mark(true));
}
export async function copyGuide(p: Publication) {
  const board = { ...p.snapshot, id: p.id, title: p.title, isFavorite: false };
  if (!p.isMine) board.camera = fit(board, true);
  const copy = newBoard(board, true, false);
  await db.publications
    .where('id')
    .equals(p.id)
    .modify((g) => {
      g.savesCount++;
    });
  notify(
    tr("Копия сохранена в «Мои проекты»"),
    () => {
      location.hash = '#/board/' + copy.id;
    },
    tr("Открыть"),
  );
}
export async function comment(publicationId: string, text: string) {
  await changeComment({
    id: id(),
    publicationId,
    text,
    ...(await author()),
    createdAt: Date.now(),
    isMine: true,
  });
}
export async function changeComment(c: Comment, remove = false) {
  if (!c.isMine) return;
  await db.transaction('rw', db.comments, db.publications, async () => {
    const p = await db.publications.get(c.publicationId);
    if (!p) return;
    if (remove) await db.comments.delete(c.id);
    else await db.comments.put(c);
    const commentsCount = await db.comments.where('publicationId').equals(p.id).count();
    await db.publications.update(p.id, { commentsCount });
  });
  if (remove)
    notify(tr("Комментарий удалён"), () => {
      changeComment(c).catch(failure);
    });
}
