import type { Board } from "../types/board";

export function snapshot(b: Board) {
  const { id: _, isFavorite, previewDataUrl, ...data } = b;
  return structuredClone(data);
}
