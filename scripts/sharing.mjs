import { chromium } from 'playwright';
import assert from 'node:assert/strict';

import { preview } from "vite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "carbon-test-"));
process.env.NOTES_MARKET_DIR = dir;
const server = await preview({ preview: { host: "127.0.0.1", port: 4217, strictPort: true } });
const url = "http://127.0.0.1:4217/";
const browser = await chromium.launch();
const a = await browser.newPage(), b = await browser.newPage();
const click = (p, text) => p.getByText(text, { exact: true }).last().click();
try {
  for (const p of [a,b]) {
    p.setDefaultTimeout(5000);
    p.on('pageerror', console.error);
  }
  await a.goto(url);
  await click(a,'Новый холст');
  await a.getByText('Доска 1', {exact:true}).first().click({button:'right'});
  await click(a,'Опубликовать в библиотеке…');
  await click(a,'Опубликовать');
  await a.getByText('Опубликовано в библиотеке').first().waitFor();
  await b.goto(url+'#/guides');
  await click(b,'Доска 1');
  await b.getByTitle('Меню публикации').click();
  await click(b,'Создать копию в проектах');
  await b.getByText(/Копия сохранена/).first().waitFor();
  const [row] = await (await b.request.get(url+'api/boards/')).json();
  assert.equal(row.isMine,false);
  const bad = await b.request.post(url+"api/boards/", {headers:{Origin:url.slice(0,-1),"X-Notes-Market":"1"},data:{...row,sourceBoardId:"invalid",snapshot:{cards:[]}}});
  assert.equal(bad.status(),400);
  const denied = await b.request.delete(url+'api/boards/'+row.id,{headers:{Origin:url.slice(0,-1),'X-Notes-Market':'1'}});
  assert.equal(denied.status(),403);
  await a.goto(url+'#/plugins');
  await click(a,'Опубликовать');
  await a.locator('input[type=file]').last().setInputFiles({name:'Test.js',mimeType:'text/javascript',buffer:Buffer.from('return {message:"OK"}')});
  await a.locator('form .hc-primary').click();
  await a.locator('.ext-row strong').first().waitFor();
  await b.goto(url+'#/plugins');
  await click(b,'Установить');
  await b.locator('form .hc-primary').click();
  await b.getByText('Установленные (1)').waitFor();
  console.log('Board copy, ownership and plugin install passed');
} catch(e) {
  for (const p of [a,b]) console.log((await p.locator('body').innerText()).slice(0,350));
  throw e;
} finally { await browser.close(); await server.close(); rmSync(dir, {recursive:true}); }
