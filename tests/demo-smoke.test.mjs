import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/ui/App.tsx', import.meta.url), 'utf8');
const reader = readFileSync(new URL('../src/ui/ReaderPane.tsx', import.meta.url), 'utf8');
const storage = readFileSync(new URL('../src/data/database.ts', import.meta.url), 'utf8');
const library = readFileSync(new URL('../src/data/library.ts', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('browser app exposes bookshelf, bookmarks, settings, and local import flows', () => {
  for (const text of ['我的书架', '我的书签', '阅读设置', '导入一本书', 'onDrop', 'removeBook']) assert.ok(app.includes(text));
  assert.match(app, /accept="\.epub,\.txt"/);
  assert.match(app, /importBook\(file\.name, bytes, format, metadata\)/);
});

test('browser reader saves positions and has page-hide persistence fallback', () => {
  assert.match(reader, /await saveProgress\(book\.id, location, latestProgress\)/);
  assert.match(reader, /async function close\(\)/);
  assert.match(reader, /async function navigate\(/);
  assert.match(reader, /foliate-view/);
  assert.match(reader, /pagehide/);
  assert.match(reader, /toggleBookmark/);
});

test('library uses IndexedDB Blobs and blocks scripts embedded in books', () => {
  assert.match(storage, /const DATABASE_NAME = 'shiye-library'/);
  assert.match(storage, /indexedDB\.open\(DATABASE_NAME/);
  assert.match(library, /new Blob\(\[bytes\]/);
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /script-src 'self'/);
});
