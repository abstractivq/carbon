import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: ['src/canvas/graphMotion.ts'], bundle: true, write: false,
  format: 'esm', loader: { '.css': 'empty' },
});
const { snapPoint } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const card = { id: 'a', x: 100, y: 100, w: 200, h: 120, pinned: false, z: 1 };
const node = { ...card, id: 'b', x: 400, graphNode: true, type: 'text' };
const board = { camera: { zoom: 1 }, cards: [card, node], lines: [{ x1: 0, x2: 100, y1: 20, y2: 20 }],
  strokes: [{ points: [0, 40, 1, 100, 40, 1] }] };
const settings = { objectSnap: true, graphSnap: false };
const hit = (x, y, exclude) => snapPoint(board, { x, y }, settings, exclude);
for (const type of ['text', 'media', 'file', 'checklist']) {
  card.type = type;
  assert.equal(hit(305, 130).card, card);
  assert.equal(hit(200, 130, 'a').card, undefined);
}
assert.equal(hit(500, 110).card, undefined);
assert.equal(hit(60, 23).y, 20);
assert.equal(hit(60, 43).y, 40);
board.cards.push({ ...card, id: 'top', z: 2 });
assert.equal(hit(200, 130).card.id, 'top');
board.camera.zoom = 4;
assert.equal(hit(305, 130).card, undefined);
settings.objectSnap = false;
settings.graphSnap = true;
assert.equal(hit(500, 110).card, node);
assert.equal(hit(200, 130).card, undefined);
assert.equal(hit(60, 41).y, 41);
