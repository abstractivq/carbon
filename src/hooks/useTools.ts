import { tr } from '../i18n';
import { usePrefs, configure, defaults } from '../stores/preferences';
import { useState } from 'react';
import type { Stroke } from '../types/board';
export type Brush = Stroke['tool'];
export type Tool = 'cursor' | 'text' | Brush | 'eraser';
export const tools = ['marker', 'pen', 'pencil', 'eraser'] as const;
export const names = {
  cursor: tr("Курсор"),
  text: tr("Текст"),
  marker: tr("Маркер"),
  pen: tr("Ручка"),
  pencil: tr("Карандаш"),
  eraser: tr("Ластик"),
};
export type Drawing = typeof defaults.drawing;
export function useTools() {
  const [tool, setTool] = useState<Tool>('cursor');
  const settings = usePrefs((s) => s.drawing);
  return { tool, setTool, settings, configure };
}
