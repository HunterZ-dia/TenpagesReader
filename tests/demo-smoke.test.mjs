import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
const technicalPlan = readFileSync(new URL('../docs/技术方案.md', import.meta.url), 'utf8');

test('desktop technical plan documents the selected stack and MVP storage', () => {
  for (const term of ['Tauri 2', 'React + TypeScript + Vite', 'SQLite', 'EPUB', 'TXT', '阅读进度', '书签', '提供覆盖处理', '切换章节时保存当前阅读位置', '离开阅读界面时再保存一次']) {
    assert.ok(technicalPlan.includes(term), `technical plan is missing ${term}`);
  }
});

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
