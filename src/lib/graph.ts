import { id, note } from '../db/seed';
import type { Board, TextCardData } from '../types/board';

const nodeStyle = {
  graphNode: true, w: 180, h: 54, fontSize: 22, fontWeight: 600, textAlign: 'center',
} as const;

export function asNode(card: TextCardData, x: number, y: number): TextCardData {
  return { ...card, ...nodeStyle, x: x - nodeStyle.w / 2, y: y - 10 };
}

export function node(board: Board, x: number, y: number, z: number, root = false): TextCardData {
  const title = board.title.replaceAll(']', '］').replaceAll('\n', ' ');
  return asNode({
    ...note(x, y, z, 'gray', '', root ? title : '[[' + title + ']]'),
    free: true,
    links: root ? undefined : { [title]: board.id },
  }, x, y);
}

export function branch(source: TextCardData, target: TextCardData) {
  return {
    id: id(), fromCardId: source.id, toCardId: target.id,
    x1: source.x + source.w / 2, y1: source.y + 10,
    x2: target.x + target.w / 2, y2: target.y + 10,
    arrow: false, color: '#99999f', width: 1, opacity: 0.53, createdAt: Date.now(),
  };
}

export function restoreGraphStyle(board: Board) {
  for (const card of board.cards) {
    if (card.type !== 'text' || !card.free) continue;
    if (card.graphNode && card.h === 44) Object.assign(card, nodeStyle);
    else if (!card.graphNode && card.links && /^\[\[[^\]\n]+\]\]$/.test(card.text))
      Object.assign(card, asNode(card, card.x + card.w / 2, card.y + card.h / 2));
    else continue;
    board.previewDataUrl = undefined;
  }
  const cards = new Map(board.cards.map(c => [c.id, c]));
  for (const line of board.lines) {
    if (line.arrow || line.color !== '#999999' || line.width !== 2 || line.opacity !== 0.8) continue;
    const a = cards.get(line.fromCardId ?? ''), b = cards.get(line.toCardId ?? '');
    if (a?.type !== 'text' || !a.free || b?.type !== 'text' || !b.free || !b.text.startsWith('•  [[') || !b.links) continue;
    for (const c of [a, b]) {
      if (c.graphNode) continue;
      c.x += c.w / 2 - 90;
      c.y += c.h / 2 - 10;
      Object.assign(c, nodeStyle);
    }
    b.text = b.text.slice(3);
    Object.assign(line, { color: '#99999f', width: 1, opacity: 0.53 });
    board.previewDataUrl = undefined;
  }
}
