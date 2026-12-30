import { create } from 'zustand';
import type { Board } from '../types/board';
import { db } from '../db/db';
type Status = 'Сохраняю…' | 'Сохранено ✓' | 'Не сохранено!';
export const useBoards = create<{ boards: Board[]; status: Status }>(() => ({
  boards: [],
  status: 'Сохранено ✓',
}));
import { renderBoardPreview } from '../lib/preview';
const previews = new Map<string, number>();
export function flushPreviews() {
  for (const id of previews.keys()) {
    clearTimeout(previews.get(id));
    previews.delete(id);
    const b = useBoards.getState().boards.find((b) => b.id === id);
    if (!b) continue;
    const next = { ...b, previewDataUrl: renderBoardPreview(b) };
    dirty.set(id, next);
    useBoards.setState((s) => ({ boards: s.boards.map((a) => (a.id === id ? next : a)) }));
  }
}
const dirty = new Map<string, Board>();
let timer = 0,
  pending = 0;
export function update(b: Board, cameraOnly = false) {
  const board = cameraOnly ? b : { ...b, updatedAt: Date.now() };
  if (!cameraOnly) {
    board.previewDataUrl = undefined;
    clearTimeout(previews.get(b.id));
    previews.set(
      b.id,
      window.setTimeout(() => {
        flushPreviews();
        void save();
      }, 3000),
    );
  }
  dirty.set(b.id, board);
  useBoards.setState((s) => ({
    boards: [board, ...s.boards.filter((a) => a.id !== b.id)],
    status: 'Сохраняю…',
  }));
  clearTimeout(timer);
  timer = window.setTimeout(save, cameraOnly ? 300 : 400);
}
export async function save() {
  if (!dirty.size) return;
  const batch = [...dirty.values()];
  pending++;
  try {
    await db.boards.bulkPut(batch);
    for (const b of batch) if (dirty.get(b.id) === b) dirty.delete(b.id);
    if (!dirty.size) useBoards.setState({ status: 'Сохранено ✓' });
  } catch {
    useBoards.setState({ status: 'Не сохранено!' });
    window.setTimeout(save, 5000);
  } finally {
    pending--;
  }
}
export async function remove(id: string) {
  clearTimeout(previews.get(id));
  previews.delete(id);
  const old = dirty.get(id);
  dirty.delete(id);
  try {
    await db.transaction('rw', db.boards, db.publications, db.comments, async () => {
      const pubs = await db.publications.filter((p) => p.sourceBoardId === id).primaryKeys();
      await db.comments.where('publicationId').anyOf(pubs).delete();
      await db.publications.bulkDelete(pubs);
      await db.boards.delete(id);
    });
    useBoards.setState((s) => ({
      boards: s.boards.filter((b) => b.id !== id),
      status: dirty.size ? s.status : 'Сохранено ✓',
    }));
  } catch {
    if (old) dirty.set(id, old);
    throw Error('Не удалось удалить доску');
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void save();
});
window.addEventListener('beforeunload', (e) => {
  if (dirty.size || pending) {
    void save();
    e.preventDefault();
    e.returnValue = true;
  }
});
