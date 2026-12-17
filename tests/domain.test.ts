import { describe, expect, it } from 'vitest';
import { sha256 } from '../src/domain/hash';
import { findDuplicateByHash } from '../src/domain/duplicate';
import { decodeText, parseTextLocation, splitTextChapters, textLocation } from '../src/domain/textBook';

describe('TXT decoding and chapter navigation', () => {
  it('decodes UTF-8 and UTF-16 BOM files', () => {
    expect(decodeText(new TextEncoder().encode('拾页阅读'))).toBe('拾页阅读');
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0xfe, 0x62]))).toBe('拾');
  });

  it('falls back to GB18030 for common legacy Chinese text', () => {
    expect(decodeText(new Uint8Array([0xd6, 0xd0, 0xce, 0xc4]))).toBe('中文');
  });

  it('splits chapter headings and preserves recoverable positions', () => {
    const chapters = splitTextChapters('序言内容\n\n第一章 开始\n第一章正文\n\n第二章 继续\n第二章正文');
    expect(chapters.map((chapter) => chapter.title)).toEqual(['前文', '第一章 开始', '第二章 继续']);
    expect(chapters[1].start).toBeGreaterThan(0);
    expect(parseTextLocation(textLocation(2, 320))).toEqual({ chapterIndex: 2, scrollTop: 320 });
    expect(parseTextLocation('broken')).toEqual({ chapterIndex: 0, scrollTop: 0 });
  });
});

describe('book identity', () => {
  it('calculates SHA-256 and detects only exact-content duplicates', async () => {
    const digest = await sha256(new TextEncoder().encode('hello'));
    expect(digest).toBe('2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
    expect(findDuplicateByHash([{ id: 'book-1', sha256: digest }], digest)).toBe('book-1');
    expect(findDuplicateByHash([{ id: 'book-1', sha256: digest }], 'different-content')).toBeNull();
  });
});
