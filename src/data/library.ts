import { appDataDir, join } from '@tauri-apps/api/path';
import { mkdir, readFile, remove, writeFile } from '@tauri-apps/plugin-fs';
import type { Book, BookFormat, Bookmark } from '../domain/models';
import { sha256 as calculateSha256 } from '../domain/hash';
import { findDuplicateByHash } from '../domain/duplicate';
import { getDatabase } from './database';

type BookRow = Book;
type BookmarkRow = Bookmark;

export async function listBooks(): Promise<Book[]> {
  const db = await getDatabase();
  return db.select<BookRow[]>('SELECT * FROM books ORDER BY COALESCE(lastReadAt, importedAt) DESC');
}

export async function getBook(id: string): Promise<Book | null> {
  const db = await getDatabase();
  const rows = await db.select<BookRow[]>('SELECT * FROM books WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function readBookFile(book: Book): Promise<Uint8Array> {
  return readFile(book.filePath);
}

export async function importBook(fileName: string, bytes: Uint8Array, format: BookFormat, metadata: { title: string; author: string; cover?: Uint8Array | null }): Promise<{ book: Book; overwritten: boolean }> {
  const db = await getDatabase();
  const sha = await calculateSha256(bytes);
  const duplicateRows = await db.select<BookRow[]>('SELECT * FROM books WHERE sha256 = $1', [sha]);
  const duplicate = duplicateRows[0];
  const duplicateId = findDuplicateByHash(duplicateRows, sha);
  const id = duplicateId ?? crypto.randomUUID();
  const dataDirectory = await join(await appDataDir(), 'books');
  await mkdir(dataDirectory, { recursive: true });
  const filePath = duplicate?.filePath ?? await join(dataDirectory, `${id}.${format}`);
  const coverPath = duplicate?.coverPath ?? (metadata.cover ? await join(dataDirectory, `${id}.jpg`) : null);
  const importedAt = Date.now();

  if (!duplicate) await writeFile(filePath, bytes);
  if (metadata.cover && coverPath && !duplicate?.coverPath) {
    try { await writeFile(coverPath, metadata.cover); } catch (error) {
      if (!duplicate) await remove(filePath).catch(() => undefined);
      await remove(coverPath).catch(() => undefined);
      throw error;
    }
  }
  const book: Book = {
    id,
    title: metadata.title || fileName.replace(/\.[^.]+$/, ''),
    author: metadata.author || '未知作者',
    format,
    filePath,
    coverPath,
    sha256: sha,
    importedAt: duplicate?.importedAt ?? importedAt,
    lastReadAt: duplicate?.lastReadAt ?? null,
    progress: duplicate?.progress ?? 0,
    lastLocation: duplicate?.lastLocation ?? null,
  };

  try {
    await db.execute(
      `INSERT INTO books (id, title, author, format, filePath, coverPath, sha256, importedAt, lastReadAt, progress, lastLocation)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT(id) DO UPDATE SET title=excluded.title, author=excluded.author, format=excluded.format,
       filePath=excluded.filePath, coverPath=excluded.coverPath, sha256=excluded.sha256`,
      [book.id, book.title, book.author, book.format, book.filePath, book.coverPath, book.sha256, book.importedAt, book.lastReadAt, book.progress, book.lastLocation],
    );
  } catch (error) {
    if (!duplicate) {
      await remove(filePath).catch(() => undefined);
      if (metadata.cover && coverPath) await remove(coverPath).catch(() => undefined);
    }
    throw error;
  }
  return { book, overwritten: Boolean(duplicate) };
}

export async function removeBook(id: string): Promise<void> {
  const db = await getDatabase();
  const book = await getBook(id);
  if (!book) return;
  await db.execute('DELETE FROM bookmarks WHERE bookId = $1', [id]);
  await db.execute('DELETE FROM books WHERE id = $1', [id]);
  await remove(book.filePath).catch(() => undefined);
  if (book.coverPath) await remove(book.coverPath).catch(() => undefined);
}

export async function saveProgress(bookId: string, location: string, progress: number): Promise<void> {
  const db = await getDatabase();
  const now = Date.now();
  await db.execute('UPDATE books SET lastLocation = $1, progress = $2, lastReadAt = $3 WHERE id = $4', [location, progress, now, bookId]);
}

export async function listBookmarks(bookId?: string): Promise<Bookmark[]> {
  const db = await getDatabase();
  if (bookId) return db.select<BookmarkRow[]>('SELECT * FROM bookmarks WHERE bookId = $1 ORDER BY createdAt DESC', [bookId]);
  return db.select<BookmarkRow[]>('SELECT * FROM bookmarks ORDER BY createdAt DESC');
}

export async function addBookmark(bookId: string, label: string, location: string): Promise<void> {
  const db = await getDatabase();
  await db.execute('INSERT INTO bookmarks (id, bookId, label, location, createdAt) VALUES ($1, $2, $3, $4, $5)', [crypto.randomUUID(), bookId, label, location, Date.now()]);
}

export async function removeBookmark(id: string): Promise<void> {
  const db = await getDatabase();
  await db.execute('DELETE FROM bookmarks WHERE id = $1', [id]);
}
