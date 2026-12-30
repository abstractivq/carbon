import { tr } from '../i18n';
import { db } from '../db/db';
import { id } from '../db/seed';
import { snapshot } from '../db/guides';
import type { Board, Publication, Comment, Profile } from '../types/board';
import { cloneBoard, validateBoard } from './export';
import { useBoards, save, flushPreviews } from '../stores/boardStore';
import {
  prefs,
  checkPrefs,
  changePrefs,
  clearPreferences,
  flushPreferences,
  useOverlay,
  type Preferences,
} from '../stores/preferences';
type StoredFile = { id: string; name: string; mime: string; size: number; poster?: string; data: string };
type Archive = {
  format: string;
  version: number;
  boards: Board[];
  publications: Publication[];
  comments: Comment[];
  files: StoredFile[];
  profile: Profile;
  settings: Preferences;
  lastBoardNumber?: number;
};
const format = 'spatial-notes-backup';
async function settle() {
  flushPreviews();
  await save();
  if (useBoards.getState().status !== 'saved')
    throw Error(tr("Закрой настройки и дождись сохранения доски."));
}
export async function exportAllData() {
  await settle();
  const [boards, publications, comments, rows, counter] = await db.transaction(
    'r',
    [db.boards, db.publications, db.comments, db.blobs, db.meta],
    () =>
      Promise.all([
        db.boards.toArray(),
        db.publications.toArray(),
        db.comments.toArray(),
        db.blobs.toArray(),
        db.meta.get('lastBoardNumber'),
      ]),
  );
  const meta = {
    format,
    version: 1,
    boards,
    publications,
    comments,
    profile: useOverlay.getState().profile,
    settings: prefs(),
    lastBoardNumber: counter?.value,
  };
  const parts: BlobPart[] = [JSON.stringify(meta).slice(0, -1) + ',"files":['];
  for (const { blob, ...record } of rows) {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    parts.push(new Blob([(parts.length > 1 ? ',' : '') + JSON.stringify({ ...record, data })]));
  }
  parts.push(']}');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(parts, { type: 'application/json' }));
  a.download = format + '-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function check(ok: unknown): asserts ok {
  if (!ok) throw Error(tr("Некорректная резервная копия"));
}
const image = (s: string) =>
  typeof s === 'string' && (!s || /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s));
export async function readBackup(file: File) {
  const data: Archive = JSON.parse(await file.text());
  check(data.format === format && data.version === 1);
  check(
    Number.isFinite(data.profile.createdAt) &&
      typeof data.profile.name === 'string' &&
      !!data.profile.name.trim() &&
      typeof data.profile.avatarEmoji === 'string',
  );
  checkPrefs(data.settings);
  if (data.lastBoardNumber !== undefined)
    check(
      Number.isSafeInteger(data.lastBoardNumber) &&
        data.lastBoardNumber >= 0 &&
        data.lastBoardNumber < Number.MAX_SAFE_INTEGER,
    );

  for (const set of [data.boards, data.publications, data.comments, data.files]) {
    check(
      Array.isArray(set) &&
        set.every((r) => typeof r.id === 'string' && r.id) &&
        new Set(set.map((x) => x.id)).size === set.length,
    );
  }
  for (const b of data.boards) {
    validateBoard(b);
    check(
      typeof b.isFavorite === 'boolean' &&
        Number.isFinite(b.updatedAt) &&
        Number.isFinite(b.createdAt) &&
        (!b.previewDataUrl || image(b.previewDataUrl)),
    );
  }
  for (const p of data.publications) {
    validateBoard({ ...p.snapshot, id: p.id, isFavorite: false });
    check(
      typeof p.title === 'string' &&
        Array.isArray(p.tags) &&
        p.tags.every((t) => typeof t === 'string') &&
        typeof p.description === 'string' &&
        image(p.previewDataUrl) &&
        Number.isFinite(p.savesCount) &&
        Number.isFinite(p.publishedAt) &&
        typeof p.liked === 'boolean' &&
        typeof p.isMine === 'boolean',
    );
    if (p.isMine) check(data.boards.some((b) => b.id === p.sourceBoardId));
  }
  for (const r of [...data.comments, ...data.publications])
    check(
      typeof r.authorName === 'string' && typeof r.authorAvatar === 'string' && typeof r.isMine === 'boolean',
    );
  for (const c of data.comments)
    check(
      typeof c.text === 'string' &&
        Number.isFinite(c.createdAt) &&
        data.publications.some((p) => p.id === c.publicationId),
    );
  for (const f of data.files)
    check(
      typeof f.data === 'string' &&
        typeof f.name === 'string' &&
        typeof f.mime === 'string' &&
        (!f.poster || image(f.poster)) &&
        Number.isSafeInteger(f.size) &&
        f.size >= 0 &&
        f.data.length === Math.ceil(f.size / 3) * 4,
    );
  return data;
}
const tables = [db.boards, db.comments, db.publications, db.blobs, db.meta];
export async function restore(data: Archive, replace: boolean) {
  await settle();
  const files = new Map(data.files.map((f) => [f.id, id()]));
  const blobs = data.files.map(({ data, ...f }) => {
    const parts: BlobPart[] = [];
    for (let i = 0; i < data.length; i += 65536) {
      const bin = atob(data.slice(i, i + 65536));
      const arr = new Uint8Array(bin.length);
      for (let j = 0; j < arr.length; j++) arr[j] = bin.charCodeAt(j);
      parts.push(arr);
    }
    const blob = new Blob(parts, { type: f.mime });
    check(blob.size === f.size);
    return { ...f, id: files.get(f.id)!, blob };
  });
  function copy(b: Board) {
    const next = cloneBoard(b, false);
    for (const c of next.cards) if ('blobId' in c) c.blobId = files.get(c.blobId) ?? id();
    return {
      ...next,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
      isFavorite: b.isFavorite,
      previewDataUrl: b.previewDataUrl,
    };
  }
  const boards = data.boards.map(copy);
  const ids = new Map(data.boards.map((b, i) => [b.id, boards[i].id]));
  function remapLinks(cards: Board['cards']) {
    for (const c of cards)
      if (c.type === 'text' && c.links)
        c.links = Object.fromEntries(
          Object.entries(c.links).map(([name, target]) => [name, ids.get(target) ?? target]),
        );
  }
  for (const board of boards) remapLinks(board.cards);
  const pubs = new Map(data.publications.map((p) => [p.id, id()]));
  const comments = data.comments.map((c) => ({ ...c, id: id(), publicationId: pubs.get(c.publicationId)! }));
  const publications = data.publications.map((p) => ({
    ...p,
    id: pubs.get(p.id)!,
    sourceBoardId: ids.get(p.sourceBoardId || ''),
    commentsCount: comments.filter((c) => c.publicationId === pubs.get(p.id)).length,
    snapshot: snapshot(copy({ ...p.snapshot, id: p.id, isFavorite: false })),
  }));
  for (const pub of publications) remapLinks(pub.snapshot.cards);
  await db.transaction('rw', tables, async () => {
    if (replace) {
      for (const table of tables) await table.clear();
      await db.meta.bulkPut([
        { key: 'profile', value: data.profile },
        { key: 'lastBoardNumber', value: data.lastBoardNumber ?? 0 },
        { key: 'seeded:v1', value: true },
        { key: 'guides:v1', value: true },
      ]);
    }
    await db.blobs.bulkAdd(blobs);
    await db.boards.bulkAdd(boards);
    await db.publications.bulkAdd(publications);
    await db.comments.bulkAdd(comments);
  });
  if (replace) {
    changePrefs(data.settings);
    flushPreferences();
    useOverlay.setState({ profile: data.profile });
  }
  useBoards.setState({ boards: await db.boards.toArray() });
}
export async function clearAll() {
  await settle();
  await db.transaction('rw', tables, async () => {
    for (const t of tables) await t.clear();
  });
  clearPreferences();
  location.replace(location.pathname + location.search + '#/');
  location.reload();
}
