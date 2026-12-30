import { useCallback, useRef } from 'react';
import { useBoards, update } from '../stores/boardStore';
import type { Board } from '../types/board';
type Content = Pick<Board, 'cards' | 'lines' | 'strokes' | 'title' | 'background'>;
type Entry = { before: Content; after: Content; label: string; key?: string; time: number };
const content = ({ cards, lines, strokes, title, background }: Board) => ({
  cards,
  lines,
  strokes,
  title,
  background,
});
export function useHistory(boardId: string) {
  const past = useRef<Entry[]>([]).current,
    future = useRef<Entry[]>([]).current;
  const current = useCallback(() => useBoards.getState().boards.find((b) => b.id === boardId)!, [boardId]);
  function commit(changes: Partial<Content>, label: string, key?: string) {
    const b = current(),
      next = { ...b, ...changes },
      now = Date.now(),
      last = past.at(-1);
    if (key && last?.key === key && (key.startsWith('gesture') || now - last.time < 1000)) {
      last.after = content(next);
      last.time = now;
    } else {
      past.push({ before: content(b), after: content(next), label, key, time: now });
      if (past.length > 100) past.shift();
    }
    future.length = 0;
    update(next);
  }
  function endGroup() {
    const last = past.at(-1);
    if (last) last.key = undefined;
  }
  function travel(redo = false) {
    const entry = (redo ? future : past).pop();
    if (!entry) return;
    entry.key = undefined;
    (redo ? past : future).push(entry);
    endGroup();
    update({ ...current(), ...(redo ? entry.after : entry.before) });
  }
  return { past, future, current, commit, travel, endGroup };
}
