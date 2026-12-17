import type { Book, BookFormat, Bookmark } from '../domain/models';
import { sha256 as calculateSha256 } from '../domain/hash';
import { findDuplicateByHash } from '../domain/duplicate';
import { getDatabase, requestResult, transactionDone } from './database';

export async function listBooks(): Promise<Book[]> {
  const db = await getDatabase();
  const books = await requestResult<Book[]>(db.transaction('books', 'readonly').objectStore('books').getAll());
  return books.sort((a, b) => (b.lastReadAt ?? b.importedAt) - (a.lastReadAt ?? a.importedAt));
}

export async function getBook(id: string): Promise<Book | null> {
  const db = await getDatabase();
  return (await requestResult<Book | undefined>(db.transaction('books', 'readonly').objectStore('books').get(id))) ?? null;
}

export async function readBookFile(book: Book): Promise<Uint8Array> {
  return new Uint8Array(await book.fileBlob.arrayBuffer());
}

export async function importBook(fileName: string, bytes: Uint8Array, format: BookFormat, metadata: { title: string; author: string; cover?: Uint8Array | null }): Promise<{ book: Book; overwritten: boolean }> {
  const db = await getDatabase();
  const sha = await calculateSha256(bytes);
  const lookup = db.transaction('books', 'readonly').objectStore('books').index('sha256').get(sha);
  const duplicate = await requestResult<Book | undefined>(lookup);
  const id = findDuplicateByHash(duplicate ? [duplicate] : [], sha) ?? crypto.randomUUID();
  const book: Book = {
    id,
    title: metadata.title || fileName.replace(/\.[^.]+$/, ''),
    author: metadata.author || '未知作者',
    format,
    fileBlob: duplicate?.fileBlob ?? new Blob([bytes], { type: format === 'epub' ? 'application/epub+zip' : 'text/plain' }),
    coverBlob: metadata.cover ? new Blob([metadata.cover]) : duplicate?.coverBlob ?? null,
    sha256: sha,
    importedAt: duplicate?.importedAt ?? Date.now(),
    lastReadAt: duplicate?.lastReadAt ?? null,
    progress: duplicate?.progress ?? 0,
    lastLocation: duplicate?.lastLocation ?? null,
  };

  try {
    const transaction = db.transaction('books', 'readwrite');
    transaction.objectStore('books').put(book);
    await transactionDone(transaction);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      throw new Error('浏览器本地空间不足，书籍没有导入。请删除一些已导入书籍后重试。');
    }
    throw error;
  }
  return { book, overwritten: Boolean(duplicate) };
}

export async function removeBook(id: string): Promise<void> {
  const db = await getDatabase();
  const transaction = db.transaction(['books', 'bookmarks'], 'readwrite');
  transaction.objectStore('books').delete(id);
  const bookmarkStore = transaction.objectStore('bookmarks');
  const request = bookmarkStore.index('bookId').openCursor(IDBKeyRange.only(id));
  request.onsuccess = () => {
    const cursor = request.result;
    if (cursor) { cursor.delete(); cursor.continue(); }
  };
  await transactionDone(transaction);
}

export async function saveProgress(bookId: string, location: string, progress: number): Promise<void> {
  const db = await getDatabase();
  const transaction = db.transaction('books', 'readwrite');
  const store = transaction.objectStore('books');
  const request = store.get(bookId);
  request.onsuccess = () => {
    const book = request.result as Book | undefined;
    if (book) store.put({ ...book, lastLocation: location, progress, lastReadAt: Date.now() });
  };
  await transactionDone(transaction);
}

export async function listBookmarks(bookId?: string): Promise<Bookmark[]> {
  const db = await getDatabase();
  const store = db.transaction('bookmarks', 'readonly').objectStore('bookmarks');
  const items = bookId
    ? await requestResult<Bookmark[]>(store.index('bookId').getAll(IDBKeyRange.only(bookId)))
    : await requestResult<Bookmark[]>(store.getAll());
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function addBookmark(bookId: string, label: string, location: string): Promise<void> {
  const db = await getDatabase();
  const transaction = db.transaction('bookmarks', 'readwrite');
  transaction.objectStore('bookmarks').add({ id: crypto.randomUUID(), bookId, label, location, createdAt: Date.now() } satisfies Bookmark);
  await transactionDone(transaction);
}

export async function removeBookmark(id: string): Promise<void> {
  const db = await getDatabase();
  const transaction = db.transaction('bookmarks', 'readwrite');
  transaction.objectStore('bookmarks').delete(id);
  await transactionDone(transaction);
}
