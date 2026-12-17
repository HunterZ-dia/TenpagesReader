import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { addBookmark, getBook, importBook, listBookmarks, listBooks, readBookFile, removeBook, saveProgress } from '../src/data/library';
import { getDatabase, transactionDone } from '../src/data/database';
import { loadPreferences, savePreference } from '../src/data/preferences';

beforeAll(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  vi.stubGlobal('IDBKeyRange', IDBKeyRange);
});

beforeEach(async () => {
  const db = await getDatabase();
  const transaction = db.transaction(['books', 'bookmarks', 'preferences'], 'readwrite');
  transaction.objectStore('books').clear();
  transaction.objectStore('bookmarks').clear();
  transaction.objectStore('preferences').clear();
  await transactionDone(transaction);
});

describe('browser library persistence', () => {
  it('stores and reads imported book bytes in IndexedDB', async () => {
    const bytes = new TextEncoder().encode('这是一本 TXT 书');
    const { book, overwritten } = await importBook('小说.txt', bytes, 'txt', { title: '小说', author: '作者' });

    expect(overwritten).toBe(false);
    expect(await readBookFile(book)).toEqual(bytes);
    expect((await listBooks()).map((item) => item.id)).toEqual([book.id]);
  });

  it('overwrites an identical file while retaining reading state and bookmarks', async () => {
    const bytes = new TextEncoder().encode('same book bytes');
    const initial = await importBook('book.txt', bytes, 'txt', { title: '旧书名', author: '作者' });
    await saveProgress(initial.book.id, '{"chapterIndex":2,"scrollTop":450}', 38);
    await addBookmark(initial.book.id, '第三章', '{"chapterIndex":2,"scrollTop":450}');

    const replacement = await importBook('renamed.txt', bytes, 'txt', { title: '新书名', author: '作者' });

    expect(replacement.overwritten).toBe(true);
    expect(replacement.book.id).toBe(initial.book.id);
    expect(replacement.book.title).toBe('新书名');
    expect(replacement.book.progress).toBe(38);
    expect(replacement.book.lastLocation).toBe('{"chapterIndex":2,"scrollTop":450}');
    expect(await listBookmarks(initial.book.id)).toHaveLength(1);
    expect(await readBookFile(replacement.book)).toEqual(bytes);
  });

  it('removes a book and its bookmarks atomically', async () => {
    const { book } = await importBook('book.txt', new TextEncoder().encode('book'), 'txt', { title: '书', author: '作者' });
    await addBookmark(book.id, '书签', '{"chapterIndex":0,"scrollTop":0}');

    await removeBook(book.id);

    expect(await getBook(book.id)).toBeNull();
    expect(await listBookmarks(book.id)).toEqual([]);
  });

  it('persists reader preferences', async () => {
    await savePreference('fontSize', 21);
    await savePreference('theme', 'green');
    await expect(loadPreferences()).resolves.toEqual({ fontSize: 21, theme: 'green' });
  });
});
