import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];

test('demo includes the core bookshelf and reader views', () => {
  assert.ok(html.includes('id="home-view"'));
  assert.ok(html.includes('id="shelf-view"'));
  assert.ok(html.includes('id="reader"'));
  assert.ok(html.includes('id="continue-card"'));
  assert.ok(html.includes('data-view="bookmarks"'));
});

test('demo includes import, search, progress, and reading controls', () => {
  for (const selector of ['id="import-open"', 'id="file-input"', 'id="search"', 'id="bookmark-toggle"', 'id="reader-font-up"', 'id="reader-theme"']) {
    assert.ok(html.includes(selector), `missing ${selector}`);
  }
  assert.match(html, /accept="\.epub,\.txt"/);
  assert.match(html, /function renderBooks\(\)/);
  assert.match(html, /function openBook\(book\)/);
  assert.match(html, /function renderBookmarks\(\)/);
});

test('inline demo script parses as JavaScript', () => {
  assert.ok(script, 'inline script is present');
  assert.doesNotThrow(() => new vm.Script(script));
});
