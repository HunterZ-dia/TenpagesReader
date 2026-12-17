import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/ui/App.tsx', import.meta.url), 'utf8');
const reader = readFileSync(new URL('../src/ui/ReaderPane.tsx', import.meta.url), 'utf8');
const config = readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8');
const capabilities = JSON.parse(readFileSync(new URL('../src-tauri/capabilities/default.json', import.meta.url), 'utf8'));

test('desktop app exposes bookshelf, bookmarks, settings, and local import flows', () => {
  for (const text of ['我的书架', '我的书签', '阅读设置', '导入一本书', 'onDrop', 'removeBook']) assert.ok(app.includes(text));
  assert.match(app, /accept="\.epub,\.txt"/);
  assert.match(app, /importBook\(file\.name, bytes, format, metadata\)/);
});

test('reader restores positions and persists at chapter changes and exit', () => {
  assert.match(reader, /await saveProgress\(book\.id, location, latestProgress\)/);
  assert.match(reader, /async function close\(\)/);
  assert.match(reader, /async function navigate\(/);
  assert.match(reader, /foliate-view/);
  assert.match(reader, /toggleBookmark/);
});

test('Windows package targets NSIS and configures script blocking CSP', () => {
  const configJson = JSON.parse(config);
  assert.deepEqual(configJson.bundle.targets, ['nsis']);
  assert.match(configJson.app.security.csp, /script-src 'self'/);
  assert.equal(configJson.app.security.assetProtocol.enable, true);
  assert.equal(existsSync(new URL('../src-tauri/icons/icon.ico', import.meta.url)), true);
  assert.ok(capabilities.permissions.includes('core:window:allow-destroy'));
});
