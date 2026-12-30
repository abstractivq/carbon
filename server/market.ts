import { checkBoard } from '../src/lib/boardFormat';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Connect } from 'vite';
import { parsePlugin } from '../src/lib/pluginFormat';

export function market(boards = false): Connect.NextHandleFunction {
  const dir = process.env.NOTES_MARKET_DIR || join(homedir(), '.local/share/zametki');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, boards ? 'boards.sqlite' : 'market.sqlite'));
  db.exec(boards ? 'CREATE TABLE IF NOT EXISTS boards (id TEXT PRIMARY KEY, owner TEXT, data TEXT)' : 'CREATE TABLE IF NOT EXISTS plugins (id TEXT PRIMARY KEY, name TEXT UNIQUE, owner TEXT, data TEXT)');
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const reply = (status: number, data: unknown) => {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    };
    try {
      const owner = req.headers.cookie?.match(/(?:^|; )notesOwner=([a-f0-9-]{36})(?:;|$)/)?.[1] || randomUUID();
      res.setHeader('Set-Cookie', 'notesOwner=' + owner + '; HttpOnly; SameSite=Strict; Path=/api/' + (boards ? 'boards' : 'plugins') + '; Max-Age=31536000');
      const path = req.url?.split('?')[0] || '/';
      if (req.method === 'GET' && path === '/') {
        if (boards) {
          const rows = db.prepare('SELECT id, owner = ? AS mine, data FROM boards ORDER BY rowid DESC').all(owner);
          return reply(200, rows.map(row => {
            const data = JSON.parse(String(row.data));
            if (!row.mine) delete data.sourceBoardId;
            return { ...data, id: row.id, isMine: !!row.mine };
          }));
        }
        const rows = db.prepare('SELECT id, owner = ? AS mine, json_remove(data, \'$.code\', \'$.template\') AS info FROM plugins ORDER BY rowid DESC').all(owner);
        return reply(200, rows.map(r => ({ id: r.id, mine: !!r.mine, ...JSON.parse(String(r.info)) })));
      }
      const id = path.slice(1);
      if (boards && req.method === 'GET') return reply(404, 'Нет доски');
      if (req.method === 'GET') {
        const row = db.prepare('SELECT data FROM plugins WHERE id=?').get(id);
        return row ? reply(200, JSON.parse(String(row.data))) : reply(404, 'Публикация удалена');
      }
      if (!req.headers.origin || new URL(req.headers.origin).host !== req.headers.host ||
          req.headers['x-notes-market'] !== '1') return reply(403, 'Запрос отклонён');
      if (req.method === 'DELETE') {
        const result = db.prepare(boards ? 'DELETE FROM boards WHERE id=? AND owner=?' : 'DELETE FROM plugins WHERE id=? AND owner=?').run(id, owner);
        return result.changes ? reply(200, true) : reply(403, 'Снять публикацию можно в браузере автора');
      }
      if (req.method !== 'POST' || (!boards && path !== '/')) return reply(405, 'Неизвестная команда');
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (boards && size > 1048576) return reply(413, 'Доска больше 1 МБ');
        if (!boards && size > 65536) return reply(413, 'Максимальный размер файла 64 КБ');
        chunks.push(chunk);
      }
      const input = JSON.parse(Buffer.concat(chunks).toString());
      if (boards) {
        const { title, description, tags, snapshot, sourceBoardId } = input;
        if (typeof title !== 'string' || !title.trim() || title.length > 200 ||
            typeof description !== 'string' || description.length > 300 || typeof sourceBoardId !== 'string' || sourceBoardId.length > 100 ||
            !Array.isArray(tags) || tags.length > 5 || !tags.every(t => typeof t === 'string' && t.length <= 100) ||
            !Array.isArray(snapshot.cards) || snapshot.cards.some((c: {type: string}) => !['text','checklist'].includes(c.type)))
          return reply(400, 'Проверь данные доски. Вложения пока не поддерживаются');
        checkBoard(snapshot);
        const old = id && db.prepare('SELECT data FROM boards WHERE id=? AND owner=?').get(id, owner);
        if (id && !old) return reply(403, 'Изменить доску может только автор');
        const now = Date.now();
        const data = JSON.stringify({ title, description, tags, snapshot, sourceBoardId,
          publishedAt: old ? JSON.parse(String(old.data)).publishedAt : now, updatedAt: now });
        if (id) db.prepare('UPDATE boards SET data=? WHERE id=? AND owner=?').run(data, id, owner);
        else {
          if (Number(db.prepare('SELECT sum(length(data)) AS n FROM boards').get()?.n) > 16000000)
            return reply(409, 'Библиотека заполнена');
          db.prepare('INSERT INTO boards VALUES (?, ?, ?)').run('shared-' + randomUUID(), owner, data);
        }
        return reply(201, true);
      }
      const p = parsePlugin(input);
      if (!p.author) return reply(400, 'Укажи автора');
      if (Number(db.prepare('SELECT count(*) AS n FROM plugins').get()?.n) >= 1000)
        return reply(409, 'Каталог заполнен');
      const result = db.prepare('INSERT OR IGNORE INTO plugins VALUES (?, ?, ?, ?)').run(randomUUID(), p.name.toLowerCase(), owner, JSON.stringify(p));
      return result.changes ? reply(201, true) : reply(409, 'Это название уже занято в маркете');
    } catch { reply(400, 'Не удалось обработать публикацию'); }
  };
}
