export interface TextChapter {
  title: string;
  start: number;
  content: string;
}

const headingPattern = /^\s*((?:第[零〇一二三四五六七八九十百千万\d]+[章节回卷篇部](?:[\s：:、.．-]+.{1,45})?)|(?:序章|序言|前言|后记|尾声|目录))\s*$/gm;

export function decodeText(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }
  const utf8Bytes = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? bytes.subarray(3) : bytes;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(utf8Bytes);
  } catch {
    try {
      return new TextDecoder('gb18030').decode(bytes);
    } catch {
      return new TextDecoder('utf-8').decode(bytes);
    }
  }
}

export function splitTextChapters(text: string): TextChapter[] {
  const matches = [...text.matchAll(headingPattern)];
  if (matches.length === 0) return [{ title: '正文', start: 0, content: text }];

  const chapters: TextChapter[] = [];
  if (matches[0].index && matches[0].index > 0) {
    const intro = text.slice(0, matches[0].index).trim();
    if (intro) chapters.push({ title: '前文', start: 0, content: intro });
  }
  matches.forEach((match, index) => {
    const start = match.index ?? 0;
    const end = matches[index + 1]?.index ?? text.length;
    chapters.push({ title: match[1].trim(), start, content: text.slice(start, end).trim() });
  });
  return chapters;
}

export function textLocation(chapterIndex: number, scrollTop: number): string {
  return JSON.stringify({ chapterIndex, scrollTop: Math.max(0, scrollTop) });
}

export function parseTextLocation(location: string | null): { chapterIndex: number; scrollTop: number } {
  if (!location) return { chapterIndex: 0, scrollTop: 0 };
  try {
    const parsed = JSON.parse(location) as { chapterIndex?: number; scrollTop?: number };
    return { chapterIndex: Math.max(0, parsed.chapterIndex ?? 0), scrollTop: Math.max(0, parsed.scrollTop ?? 0) };
  } catch {
    return { chapterIndex: 0, scrollTop: 0 };
  }
}
