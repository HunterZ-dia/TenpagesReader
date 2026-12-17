import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/ui/App.tsx', import.meta.url), 'utf8');
const reader = readFileSync(new URL('../src/ui/ReaderPane.tsx', import.meta.url), 'utf8');
const navigation = readFileSync(new URL('../src/reader/navigation.ts', import.meta.url), 'utf8');
const storage = readFileSync(new URL('../src/data/database.ts', import.meta.url), 'utf8');
const library = readFileSync(new URL('../src/data/library.ts', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const productDesign = readFileSync(new URL('../产品设计文档.md', import.meta.url), 'utf8');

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
  assert.match(reader, /aria-label="上一页"/);
  assert.match(reader, /aria-label="下一页"/);
  assert.match(reader, /pageDirectionForKey\(event\.key\)/);
  assert.match(reader, /onEpubContentLoad/);
  assert.match(navigation, /ArrowLeft/);
  assert.match(navigation, /ArrowRight/);
  assert.match(reader, /turnEpubPage\(foliateRef\.current, direction\)/);
});

test('library uses IndexedDB Blobs and blocks scripts embedded in books', () => {
  assert.match(storage, /const DATABASE_NAME = 'shiye-library'/);
  assert.match(storage, /indexedDB\.open\(DATABASE_NAME/);
  assert.match(library, /new Blob\(\[bytes\]/);
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /script-src 'self'/);
});

test('README explains reader features, local storage, and how to run or deploy it', () => {
  for (const text of ['阅读 EPUB', '阅读 TXT', '书签与进度', 'IndexedDB', 'pnpm dev', 'pnpm build', 'DRM']) {
    assert.ok(readme.includes(text), `README should explain ${text}`);
  }
});

test('product design documents page turning, shelf filters, and duplicate import behavior', () => {
  for (const text of ['上一页/下一页', 'PageUp/PageDown', '筛选', '相同文件内容再次导入', '本地存储']) {
    assert.ok(productDesign.includes(text), `Product design should describe ${text}`);
  }
});
