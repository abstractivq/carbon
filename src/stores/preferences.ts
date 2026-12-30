import { tr } from '../i18n';
import { create } from 'zustand';
import type { BoardBackground, Profile } from '../types/board';
import { ids, type Bindings } from '../lib/hotkeys';
export const defaults = {
  theme: 'dark' as 'light' | 'dark',
  home: 'twilight' as 'twilight' | 'coal' | 'dots',
  showDates: true,
  background: { kind: 'dots', bg: '#151515', accent: '#323232', step: 28, opacity: 0.07 } as BoardBackground,
  speed: 1,
  cursor: true,
  wheelPan: false,
  magnet: true,
  graphSnap: true,
  objectSnap: true,
  inertia: true,
  grid: false,
  hint: true,
  minimap: false,
  drawing: {
    marker: { color: '#4f8dff', width: 6, opacity: 0.9, density: 0.85 },
    pen: { color: '#eeeeee', width: 3, opacity: 1, density: 1 },
    pencil: { color: '#b8b8b8', width: 2, opacity: 0.45, density: 0.4 },
    radius: 10,
    over: false,
    pressure: true,
    recent: [] as string[],
    line: { color: '#a7a7a7', width: 1.5, opacity: 0.45, arrow: true },
  },
  hotkeys: {} as Bindings,
};
export type Preferences = typeof defaults;
const key = 'hc:preferences:v1';
function validate(value: unknown, base: unknown): boolean {
  if (typeof base === 'number') return Number.isFinite(value);
  if (typeof base !== 'object' || !base) return typeof value === typeof base;
  if (Array.isArray(base)) return Array.isArray(value) && value.every((v) => typeof v === 'string');
  return (
    !!value &&
    typeof value === 'object' &&
    Object.entries(base).every(([k, v]) => validate((value as Record<string, unknown>)[k], v))
  );
}
export function checkPrefs(p: Preferences) {
  if (p && p.graphSnap === undefined) p.graphSnap = true;
  if (p && p.objectSnap === undefined) p.objectSnap = p.graphSnap;
  if (p && p.inertia === undefined) p.inertia = true;
  if (p && p.minimap === undefined) p.minimap = false;
  if (
    !validate(p, defaults) ||
    !['dots', 'grid', 'plain', 'noise'].includes(p.background.kind) ||
    !['dark', 'light'].includes(p.theme) ||
    !['twilight', 'coal', 'dots'].includes(p.home) ||
    p.background.step < 16 ||
    p.background.step > 64 ||
    p.background.opacity < 0 ||
    p.background.opacity > 0.2 ||
    p.speed < 0.5 ||
    p.speed > 2 ||
    ![
      p.background.accent,
      p.background.bg,
      p.drawing.marker.color,
      p.drawing.pen.color,
      p.drawing.pencil.color,
      p.drawing.line.color,
      ...p.drawing.recent,
    ].every((v) => /^#[0-9a-f]{6}$/i.test(v)) ||
    Object.entries(p.hotkeys).some(
      ([a, k]) => !ids.some((id) => id === a) || (k !== null && typeof k !== 'string'),
    )
  )
    throw Error(tr("Некорректные настройки"));
  return p;
}
function read() {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return checkPrefs(JSON.parse(raw));
    return checkPrefs({
      ...defaults,
      magnet: localStorage.getItem('hc:magnet') !== 'false',
      grid: localStorage.getItem('hc:grid') === 'true',
      drawing: { ...defaults.drawing, ...JSON.parse(localStorage.getItem('hc:drawing:v1') || '{}') },
    });
  } catch {
    return defaults;
  }
}
export const usePrefs = create<Preferences>(() => read());
export const prefs = usePrefs.getState;
export const changePrefs = (patch: Partial<Preferences>) => usePrefs.setState(patch);
export const configure = (patch: Partial<Preferences['drawing']>) =>
  changePrefs({ drawing: { ...prefs().drawing, ...patch } });
let timer = 0,
  dirty = false;
export function flushPreferences() {
  if (!dirty) return;
  localStorage.setItem(key, JSON.stringify(prefs()));
  dirty = false;
}
function style() {
  const root = document.documentElement;
  root.dataset.theme = prefs().theme;
  root.dataset.home = prefs().home;
  root.dataset.dates = String(prefs().showDates);
}
style();
usePrefs.subscribe(() => {
  style();
  dirty = true;
  clearTimeout(timer);
  timer = window.setTimeout(flushPreferences, 100);
});
window.addEventListener('pagehide', flushPreferences);
export function clearPreferences() {
  dirty = false;
  clearTimeout(timer);
  for (const name of [key, 'hc:magnet', 'hc:grid', 'hc:drawing:v1']) localStorage.removeItem(name);
}
export const useOverlay = create<{ profile: Profile; modal?: 'help' }>(() => ({
  profile: { name: tr("Аноним"), avatarEmoji: '', createdAt: Date.now() },
}));
export function showModal(modal?: 'help') {
  useOverlay.setState({ modal });
}
