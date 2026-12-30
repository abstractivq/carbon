import type { Board, TextCardData } from '../types/board';

export function resolveLink(boards: Board[], source: string, c: TextCardData, label: string) {
  const id = Object.hasOwn(c.links ?? {}, label) ? c.links?.[label] : undefined;
  return boards.find((b) => b.id !== source && (id ? b.id === id : b.title === label));
}
