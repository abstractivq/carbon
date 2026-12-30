import { tr } from '../i18n';
import { prefs } from '../stores/preferences';
import { nanoid } from 'nanoid';
import type { Board, TextCardData, ChecklistCardData } from '../types/board';
import { db } from './db';
export const id = () => nanoid(10);
import { colors } from '../lib/boardFormat';
export { colors };
export function note(
  x: number,
  y: number,
  z: number,
  color = colors[(z - 1) % colors.length],
  title = '',
  text = '',
  w = 260,
  h = 150,
): TextCardData {
  return {
    id: id(),
    type: 'text',
    x,
    y,
    w,
    h,
    z,
    color,
    title,
    text,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    fontFamily: 'inter',
    fontWeight: 400,
    fontSize: 14,
    textAlign: 'left',
    collapsed: false,
    collapsedH: h,
    locked: false,
    pinned: false,
    opacity: 1,
    fill: 'soft',
    radius: 8,
  };
}
export async function createNumberedBoard(boards: Board[]) {
  return db.transaction('rw', db.boards, db.meta, async () => {
    const key = 'lastBoardNumber';
    const saved = (await db.meta.get(key))?.value;
    let last = typeof saved === 'number' ? saved : 0;
    for (const board of boards) {
      const match = /^(?:Доска|Board)\s+(\d+)$/i.exec(board.title.trim());
      if (match && Number.isSafeInteger(+match[1]) && +match[1] < Number.MAX_SAFE_INTEGER)
        last = Math.max(last, +match[1]);
    }
    const b = blank();
    b.title = (tr("Доска") + " ") + (last + 1);
    await db.boards.add(b);
    await db.meta.put({ key, value: last + 1 });
    return b;
  });
}
export function blank(): Board {
  return {
    id: id(),
    title: tr("Доска 1"),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    camera: { x: 0, y: 0, zoom: 1 },
    background: { ...prefs().background },
    cards: [],
    strokes: [],
    lines: [],
    isFavorite: false,
  };
}
export async function seed() {
  await db.transaction('rw', db.boards, db.meta, async () => {
    if (await db.meta.get('seeded:v1')) return;
    const b = blank();
    b.title = tr("Мой холст");
    b.camera = { x: innerWidth / 2 + 40, y: innerHeight / 2 - 65, zoom: 0.84 };
    const list: ChecklistCardData = {
      ...note(-100, 35, 2, 'yellow', tr("С чего начать"), '', 300, 225),
      type: 'checklist',
      items: [
        tr("Нажми N, чтобы создать заметку"),
        tr("Перетащи заметку за полоску"),
        tr("Нарисуй что-нибудь"),
        tr("Соедини две заметки стрелкой"),
      ].map((text, i) => ({ text, id: id(), done: i % 2 === 0 })),
    };
    b.cards = [
      note(
        -460,
        35,
        1,
        'violet',
        tr("Привет 👋"),
        tr("Это твой бесконечный холст. Двигай заметку за полоску сверху, нажми на текст и пиши."),
        300,
        170,
      ),
      list,
      note(-102, -145, 3, 'orange', tr("Быстрая мысль"), tr("Дважды кликни по тексту, чтобы его изменить."), 278),
      note(202, -188, 4, 'green', tr("Навигация"), tr("Зажми пробел и тяни мышью в любом месте.")),
      note(225, 10, 5, 'cyan', tr("Масштаб"), tr("Крути колесо, чтобы приблизить то, что под курсором."), 260, 178),
      note(-418, 235, 6, 'lime', tr("Идея"), tr("Потяни за любой угол, чтобы растянуть карточку.")),
      note(
        -102,
        285,
        7,
        'red',
        tr("На потом"),
        tr("Возвращайся сюда в любой момент. Холст запомнит, где ты остановился."),
        280,
        158,
      ),
    ];
    b.lines = [
      {
        id: id(),
        fromCardId: list.id,
        toCardId: b.cards[0].id,
        x1: -100,
        y1: 130,
        x2: -160,
        y2: 130,
        color: '#bbb',
        opacity: 0.45,
        width: 1.5,
        arrow: true,
        createdAt: Date.now(),
      },
    ];
    b.strokes = [
      [-440, 218, -320, 206, -200, 218],
      [235, 207, 310, 196, 401, 204],
    ].map((points) => ({
      id: id(),
      tool: 'marker',
      width: 6,
      opacity: 0.9,
      density: 0.85,
      color: '#a3a3a3',
      points: points.flatMap((p, i) => (i % 2 ? [p, 0.5] : [p])),
      createdAt: Date.now(),
    }));
    await db.boards.add(b);
    await db.meta.put({ key: 'seeded:v1', value: true });
  });
}
