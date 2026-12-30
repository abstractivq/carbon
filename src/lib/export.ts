import { tr } from '../i18n';
import { checkBoard } from './boardFormat';
export { validCards } from './boardFormat';
import { limitCamera } from '../canvas/canvas-geometry';
import { id } from '../db/seed';
import { update, save } from '../stores/boardStore';
import type { Board, Card } from '../types/board';

function parse(text: string): Board {
  const data = JSON.parse(text);
  return validateBoard(data.board, data.format, data.version);
}
export function validateBoard(b: Board, format = 'spatial-notes-board', version = 1) {
  checkBoard(b, format, version);
  b.camera = limitCamera(b.camera);
  return b;
}
export function copyCard(c: Card): Card {
  const copy = { ...c, id: id(), createdAt: Date.now(), updatedAt: Date.now() };
  if (copy.type === 'checklist') copy.items = copy.items.map((item) => ({ ...item, id: id() }));
  return copy;
}
export function cloneBoard(b: Board, duplicate = true) {
  const cards = b.cards.map(copyCard);
  const ids = new Map(b.cards.map((c, i) => [c.id, cards[i].id]));
  const copy: Board = {
    ...b,
    id: id(),
    camera: limitCamera(b.camera),
    title: b.title + (duplicate ? (" " + tr("(копия)")) : ''),
    cards,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isFavorite: false,
    previewDataUrl: undefined,
    lines: b.lines.map((l) => ({
      ...l,
      id: id(),
      fromCardId: ids.get(l.fromCardId || ''),
      toCardId: ids.get(l.toCardId || ''),
    })),
    strokes: b.strokes.map((s) => ({ ...s, id: id() })),
  };
  return copy;
}
export function newBoard(b: Board, duplicate = true, open = true) {
  const copy = cloneBoard(b, duplicate);
  update(copy);
  void save();
  if (open) location.hash = '/board/' + copy.id;
  return copy;
}
export function exportBoardJson(board: Board) {
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify({
          format: 'spatial-notes-board',
          version: 1,
          board: { ...board, previewDataUrl: undefined },
        }),
      ],
      { type: 'application/json' },
    ),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = board.title + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function importBoardJson(onError: () => void) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      newBoard(parse(await file.text()), false);
    } catch {
      onError();
    }
  };
  input.click();
}
