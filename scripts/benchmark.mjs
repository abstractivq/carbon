import { chromium } from 'playwright';
import { preview } from 'vite';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const folder = mkdtempSync(join(tmpdir(), 'notes-benchmark-'));
const file = join(folder, 'stress.json');
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
let browser;
try {
  execFileSync(process.execPath, ['scripts/stress.mjs', file]);
  browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=gl'] });
  const session = await browser.newBrowserCDPSession();
  const { gpu } = await session.send('SystemInfo.getInfo');
  console.info(gpu.auxAttributes.glRenderer);
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.resolvedUrls.local[0]);
  const button = name => page.getByRole('button', { name, exact: true });
  const title = 'Проверка 300 + 1000';
  await button('Новый холст').click();
  await page.locator('.hc-boardname').click({ button: 'right' });
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name: 'Импорт JSON' }).click();
  await (await chooser).setFiles(file);
  await button(title).waitFor();
  await page.keyboard.press('Control+s');
  await page.waitForFunction(() => document.querySelector(".hc-boardname")?.dataset.saved === "true");
  await page.getByRole('link', { name: 'На главную' }).click();
  const tile = page.getByRole('link', { name: title });
  await tile.waitFor();
  const opening = await tile.evaluate(async el => {
    const start = performance.now();
    el.click();
    while (!document.querySelector('.hc-card')) {
      if (performance.now() - start > 10000) throw Error('Доска не открылась');
      await new Promise(requestAnimationFrame);
    }
    await new Promise(requestAnimationFrame);
    return performance.now() - start;
  });
  console.info('Открытие, мс', Math.round(opening));
  const results = await page.evaluate(async () => {
    const surface = document.querySelector('.hc-surface');
    const world = surface.querySelector('.hc-world');
    const pointer = (type, x) => surface.dispatchEvent(new PointerEvent(type, {
      bubbles: true, clientX: x, clientY: 325, pointerId: 1, buttons: type === 'pointerup' ? 0 : 1,
    }));
    const rows = [];
    for (const mode of ['Покой', 'Панорама', 'Масштаб']) {
      if (mode === 'Панорама') pointer('pointerdown', 450);
      const start = await new Promise(requestAnimationFrame);
      let t = start;
      const intervals = [], positions = new Set();
      while (t - start < 3000) {
        if (mode === 'Панорама') pointer('pointermove', 450 + Math.sin((t - start) / 390) * 320);
        if (mode === 'Масштаб') surface.dispatchEvent(new WheelEvent('wheel', {
          clientX: 640, clientY: 400, deltaY: 14 * Math.sin((t - start) / 330), cancelable: true, bubbles: true,
        }));
        positions.add(world.style.transform);
        const next = await new Promise(requestAnimationFrame);
        intervals.push(next - t);
        t = next;
      }
      if (mode === 'Панорама') pointer('pointerup', 450);
      if (mode !== 'Покой' && positions.size < 2) throw Error('Камера не сдвинулась');
      rows.push({ mode, fps: +(intervals.length * 1000 / (t - start)).toFixed(1),
        slowFrames: intervals.filter(ms => ms > 24).length, positions: positions.size });
    }
    return rows;
  });
  console.table(results);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
  rmSync(folder, { recursive: true, force: true });
}
