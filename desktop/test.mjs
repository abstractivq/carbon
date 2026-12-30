import { _electron } from 'playwright';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const dir = mkdtempSync(join(tmpdir(), 'carbon-desktop-'));
try {
  for (const first of [true, false]) {
    const app = await _electron.launch({ executablePath: process.env.ELECTRON || '/usr/lib/electron43/electron',
      args: process.env.CARBON_PACKAGED ? [] : ['dist/main.cjs'], timeout: 30000,
      env: { ...process.env, XDG_CONFIG_HOME: dir, NOTES_MARKET_DIR: dir } });
    try {
      const page = await app.firstWindow({timeout: 30000});
      page.setDefaultTimeout(30000);
      if (first) await page.getByText('New board', {exact:true}).click();
      await page.locator('.hc-boardname').waitFor();
      assert.equal(await page.locator('.hc-boardname').textContent(), 'Board 1');
      assert.equal(await page.locator('html').getAttribute('lang'), first ? 'en' : 'ru');
      await page.getByTitle(first ? 'Settings' : 'Настройки', {exact:true}).click();
      await page.getByText(first ? 'Русский' : 'English', {exact:true}).click();
      await page.getByRole('heading', {name:first ? 'Язык' : 'Language', exact:true}).waitFor();
      await page.getByRole('link',{name:first ? 'Назад' : 'Back', exact:true}).click();
      await page.locator('.hc-boardname').waitFor();
      assert.equal(await page.locator('.hc-boardname').textContent(), 'Board 1');
      assert.deepEqual(await page.evaluate(async () => (await fetch('/api/plugins/')).json()), []);
      assert.equal((await fetch(new URL('/api/boards/', page.url()))).status, 403);
    } finally { await app.close(); }
  }
  console.log('Desktop launch, language switching, persistence and API isolation passed');
} finally { rmSync(dir, {recursive:true,force:true}); }
