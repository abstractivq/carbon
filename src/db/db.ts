import { tr } from '../i18n';
import type { Board, Publication, Comment } from '../types/board';
import Dexie, { type Table } from 'dexie';

class AppDB extends Dexie {
  boards!: Table<Board, string>;
  blobs!: Table<
    { id: string; blob: Blob; poster?: string; name: string; mime: string; size: number },
    string
  >;
  publications!: Table<Publication, string>;
  comments!: Table<Comment, string>;
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super('spatial-notes');
    this.version(1).stores({
      boards: 'id, updatedAt, isFavorite',
      blobs: 'id',
      publications: 'id, publishedAt, isMine',
      comments: 'id, publicationId, createdAt',
      meta: 'key',
    });
  }
}
export const db = new AppDB();

// Пока хотя бы одна вкладка хранит историю отмены, её вложения ещё могут понадобиться.
export async function protectAttachments() {
  if (!navigator.locks) return;
  const name = 'spatial-notes:attachments';
  try {
    await navigator.locks.request(name, { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      await db.transaction('rw', db.boards, db.publications, db.blobs, async () => {
        const unused = new Set(await db.blobs.toCollection().primaryKeys());
        if (!unused.size) return;
        function keep(cards: Board['cards']) {
          for (const card of cards) if ('blobId' in card) unused.delete(card.blobId);
        }
        await db.boards.each(b => keep(b.cards));
        await db.publications.each(p => keep(p.snapshot.cards));
        if (unused.size) await db.blobs.bulkDelete([...unused]);
      });
    });
  } catch (error) {
    console.warn(tr("Не удалось проверить вложения"), error);
  }
  await new Promise<void>((ready) => {
    void navigator.locks.request(name, { mode: 'shared' }, () => {
      ready();
      return new Promise<void>(() => {});
    }).catch(() => ready());
  });
}
