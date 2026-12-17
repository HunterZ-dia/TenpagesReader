import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  execute: vi.fn(),
  writeFile: vi.fn(),
  remove: vi.fn(),
  mkdir: vi.fn(),
  readFile: vi.fn(),
}));

vi.mock('../src/data/database', () => ({ getDatabase: async () => ({ select: mocks.select, execute: mocks.execute }) }));
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: async () => 'C:/app-data', join: async (...parts: string[]) => parts.join('/') }));
vi.mock('@tauri-apps/plugin-fs', () => ({ writeFile: mocks.writeFile, remove: mocks.remove, mkdir: mocks.mkdir, readFile: mocks.readFile }));

import { importBook, removeBook } from '../src/data/library';

describe('local library persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.select.mockResolvedValue([]);
    mocks.execute.mockResolvedValue({ rowsAffected: 1 });
    mocks.writeFile.mockResolvedValue(undefined);
    mocks.remove.mockResolvedValue(undefined);
    mocks.mkdir.mockResolvedValue(undefined);
  });

  it('overwrites a byte-identical book while preserving reading state', async () => {
    const bytes = new TextEncoder().encode('same epub bytes');
    const expectedHash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    mocks.select.mockResolvedValue([{ id: 'existing', sha256: expectedHash, filePath: 'C:/books/existing.epub', coverPath: null, importedAt: 1, lastReadAt: 2, progress: 42, lastLocation: 'epubcfi(/6/4)' }]);

    const result = await importBook('book.epub', bytes, 'epub', { title: '标题', author: '作者' });

    expect(result.overwritten).toBe(true);
    expect(result.book.id).toBe('existing');
    expect(result.book.progress).toBe(42);
    expect(result.book.lastLocation).toBe('epubcfi(/6/4)');
    expect(mocks.writeFile).not.toHaveBeenCalled();
    expect(mocks.execute).toHaveBeenCalledOnce();
  });

  it('removes failed new imports so the shelf does not point to a partial file', async () => {
    mocks.execute.mockRejectedValueOnce(new Error('database unavailable'));
    const bytes = new TextEncoder().encode('new book');

    await expect(importBook('book.txt', bytes, 'txt', { title: '书', author: '未知作者' })).rejects.toThrow('database unavailable');
    expect(mocks.remove).toHaveBeenCalledOnce();
  });

  it('deletes bookmarks before removing a book and its managed files', async () => {
    mocks.select.mockResolvedValue([{ id: 'book-id', filePath: 'C:/books/book.txt', coverPath: 'C:/books/book.jpg' }]);

    await removeBook('book-id');

    expect(mocks.execute.mock.calls.map(([query]) => query)).toEqual([
      'DELETE FROM bookmarks WHERE bookId = $1',
      'DELETE FROM books WHERE id = $1',
    ]);
    expect(mocks.remove).toHaveBeenCalledTimes(2);
  });
});
