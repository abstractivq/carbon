import { writeFileSync } from 'node:fs';
const time = Date.UTC(2026, 0, 1);
const cards = Array.from({ length: 300 }, (_, i) => ({
  id: 'card-' + i,
  type: 'text',
  x: ((i % 20) - 10) * 280,
  y: (Math.floor(i / 20) - 7) * 176,
  w: 260,
  h: 150,
  z: i,
  color: 'gray',
  fill: 'soft',
  opacity: 1,
  radius: 8,
  collapsed: false,
  collapsedH: 150,
  pinned: false,
  locked: false,
  createdAt: time,
  updatedAt: time,
  title: 'Задача ' + (i + 1),
  text: 'Собрать примеры, проверить детали и обсудить результат.',
  fontFamily: 'inter',
  fontSize: 14,
  fontWeight: 400,
  textAlign: 'left',
}));
const strokes = Array.from({ length: 1000 }, (_, i) => {
  const x = ((i * 149) % 5600) - 2800,
    y = ((i * 193) % 2620) - 1310;
  const points = Array.from({ length: 28 }, (_, j) => [x + j * 5, y + 16 * Math.sin(i + j / 5), 0.6]).flat();
  return {
    id: 'stroke-' + i,
    tool: ['pen', 'pencil', 'marker'][i % 3],
    color: '#bbbbbb',
    width: 4,
    density: 0.9,
    opacity: 0.8,
    points,
    createdAt: time + i,
  };
});
const board = {
  id: 'stress',
  title: 'Проверка 300 + 1000',
  createdAt: time,
  updatedAt: time,
  isFavorite: false,
  camera: { x: 640, y: 400, zoom: 0.75 },
  background: { kind: 'dots', bg: '#151515', accent: '#323232', step: 28, opacity: 0.07 },
  cards,
  strokes,
  lines: [],
};
writeFileSync(
  process.argv[2] || 'stress.json',
  JSON.stringify({ format: 'spatial-notes-board', version: 1, board }),
);
