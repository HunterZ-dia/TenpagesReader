import { useEffect, useMemo, useRef, useState } from 'react';
import type { Book, Bookmark, Preferences, TocItem } from '../domain/models';
import { decodeText, parseTextLocation, splitTextChapters, textLocation } from '../domain/textBook';
import { readBookFile, saveProgress, addBookmark, listBookmarks, removeBookmark } from '../data/library';
import { flattenToc } from '../reader/foliate';
import type { FoliateView } from '../reader/foliate';
import { pageDirectionForKey, turnEpubPage, type PageDirection } from '../reader/navigation';

interface ReaderPaneProps {
  book: Book;
  initialLocation?: string | null;
  preferences: Preferences;
  onClose: () => void;
  onPreferencesChange: (preferences: Preferences) => void;
}

const themeColors = { paper: '#f4f1e9', white: '#ffffff', green: '#edf2e9' };

export default function ReaderPane({ book, initialLocation, preferences, onClose, onPreferencesChange }: ReaderPaneProps) {
  const [toc, setToc] = useState<TocItem[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [chapters, setChapters] = useState<ReturnType<typeof splitTextChapters>>([]);
  const [error, setError] = useState('');
  const savedLocation = initialLocation ?? book.lastLocation;
  const [currentLocation, setCurrentLocation] = useState(savedLocation ?? '');
  const [progress, setProgress] = useState(book.progress);
  const [epubReady, setEpubReady] = useState(false);
  const [page, setPage] = useState('');
  const foliateRef = useRef<FoliateView | null>(null);
  const contentDocumentsRef = useRef<Set<Document>>(new Set());
  const textScrollRef = useRef<HTMLDivElement>(null);
  const turnPageRef = useRef<(direction: PageDirection) => Promise<void>>(async () => undefined);
  const persistLocationRef = useRef<() => Promise<void>>(async () => undefined);
  const locationRef = useRef(currentLocation);
  const bg = themeColors[preferences.theme];

  const chapter = chapters[chapterIndex];
  const paragraphs = useMemo(() => chapter?.content.split(/\n\s*\n/).filter(Boolean) ?? [], [chapter]);

  useEffect(() => {
    let cancelled = false;
    let openedView: FoliateView | null = null;
    const relocate = (event: Event) => {
      const detail = (event as CustomEvent).detail as { cfi?: string; fraction?: number; location?: { current?: number; total?: number } };
      if (detail.cfi) { locationRef.current = detail.cfi; setCurrentLocation(detail.cfi); }
      if (typeof detail.fraction === 'number') setProgress(Math.round(detail.fraction * 100));
      if (detail.location?.current) setPage(`位置 ${detail.location.current}`);
    };
    setError(''); setToc([]); setChapters([]); setBookmarks([]); setCurrentLocation(savedLocation ?? ''); locationRef.current = savedLocation ?? '';
    setProgress(book.progress); setEpubReady(false);
    void listBookmarks(book.id).then((items) => { if (!cancelled) setBookmarks(items); });
    void readBookFile(book).then(async (bytes) => {
      if (cancelled) return;
      if (book.format === 'txt') {
        const parsed = splitTextChapters(decodeText(bytes));
        setChapters(parsed);
        setToc(parsed.map((item, index) => ({ label: item.title, href: String(index) })));
        const saved = parseTextLocation(savedLocation);
        setChapterIndex(Math.min(saved.chapterIndex, parsed.length - 1));
        setTimeout(() => { if (!cancelled && textScrollRef.current) textScrollRef.current.scrollTop = saved.scrollTop; }, 0);
        return;
      }
      const el = foliateRef.current;
      if (!el) return;
      openedView = el;
      el.addEventListener('relocate', relocate);
      try {
        await el.open(new File([bytes], `${book.title}.epub`, { type: 'application/epub+zip' }));
        if (cancelled) return;
        el.renderer.setStyles?.(`body { background: ${bg}; color: #45483f; font-size: ${preferences.fontSize}px; } p, li { line-height: 1.9; }`);
        setToc(flattenToc(el.book.toc ?? []));
        setEpubReady(true);
        if (savedLocation) await el.goTo(savedLocation);
      } catch (cause) {
        setError(`这本 EPUB 无法打开：${cause instanceof Error ? cause.message : '文件格式不受支持'}`);
      }
    }).catch((cause) => setError(cause instanceof Error ? cause.message : '读取书籍失败'));
    return () => { cancelled = true; openedView?.removeEventListener('relocate', relocate); };
  }, [book.id, book.format, savedLocation]);

  useEffect(() => {
    if (book.format !== 'epub' || !epubReady || !foliateRef.current) return;
    const el = foliateRef.current;
    el.renderer.setStyles?.(`body { background: ${bg}; color: #45483f; font-size: ${preferences.fontSize}px; } p, li { line-height: 1.9; }`);
  }, [book.format, epubReady, bg, preferences.fontSize]);

  useEffect(() => {
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') {
        void persistLocationRef.current().catch((cause) => setError(`阅读进度未能保存：${cause instanceof Error ? cause.message : '浏览器本地写入失败'}`));
      }
    };
    window.addEventListener('pagehide', saveWhenHidden);
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      window.removeEventListener('pagehide', saveWhenHidden);
      document.removeEventListener('visibilitychange', saveWhenHidden);
    };
  }, [book.id]);

  async function persistLocation(): Promise<void> {
    let location = locationRef.current;
    let latestProgress = progress;
    if (book.format === 'txt') {
      const scroll = textScrollRef.current;
      location = textLocation(chapterIndex, scroll?.scrollTop ?? 0);
      const withinChapter = scroll && scroll.scrollHeight > scroll.clientHeight
        ? scroll.scrollTop / (scroll.scrollHeight - scroll.clientHeight)
        : 0;
      latestProgress = Math.min(99, Math.round(((chapterIndex + withinChapter) / Math.max(chapters.length, 1)) * 100));
      setProgress(latestProgress);
    }
    if (location) await saveProgress(book.id, location, latestProgress);
  }
  persistLocationRef.current = persistLocation;

  async function close(): Promise<void> {
    try {
      await persistLocation();
      onClose();
    } catch (cause) {
      setError(`阅读进度未能保存：${cause instanceof Error ? cause.message : '本地数据库写入失败'}`);
    }
  }

  async function navigate(item: TocItem, index: number): Promise<void> {
    try {
      if (book.format === 'txt') {
        await persistLocation();
        setChapterIndex(index);
        if (textScrollRef.current) textScrollRef.current.scrollTop = 0;
        const location = textLocation(index, 0);
        locationRef.current = location; setCurrentLocation(location);
        await saveProgress(book.id, location, Math.round((index / Math.max(chapters.length, 1)) * 100));
      } else {
        await foliateRef.current?.goTo(item.href);
        await persistLocation();
      }
    } catch (cause) {
      setError(`无法保存阅读位置：${cause instanceof Error ? cause.message : '本地数据库写入失败'}`);
    }
  }

  async function turnPage(direction: PageDirection): Promise<void> {
    try {
      if (book.format === 'epub') {
        if (!epubReady || !foliateRef.current) return;
        await turnEpubPage(foliateRef.current, direction);
        return;
      }

      const scroll = textScrollRef.current;
      if (!scroll) return;
      const distance = Math.max(160, scroll.clientHeight * 0.85);
      scroll.scrollBy({ top: direction === 'next' ? distance : -distance, behavior: 'auto' });
      const nextLocation = textLocation(chapterIndex, scroll.scrollTop);
      locationRef.current = nextLocation;
      setCurrentLocation(nextLocation);
      const maxScroll = Math.max(scroll.scrollHeight - scroll.clientHeight, 0);
      const withinChapter = maxScroll ? scroll.scrollTop / maxScroll : 0;
      setProgress(Math.min(99, Math.round(((chapterIndex + withinChapter) / Math.max(chapters.length, 1)) * 100)));
    } catch (cause) {
      setError(`无法翻页：${cause instanceof Error ? cause.message : '阅读器操作失败'}`);
    }
  }

  turnPageRef.current = turnPage;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')) return;
      const direction = pageDirectionForKey(event.key);
      if (!direction) return;
      event.preventDefault();
      void turnPageRef.current(direction);
    };
    const onEpubContentLoad = (event: Event) => {
      const doc = (event as CustomEvent<{ doc?: Document }>).detail?.doc;
      if (!doc || contentDocumentsRef.current.has(doc)) return;
      doc.addEventListener('keydown', onKeyDown);
      contentDocumentsRef.current.add(doc);
    };
    const view = foliateRef.current;
    document.addEventListener('keydown', onKeyDown);
    view?.addEventListener('load', onEpubContentLoad);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      view?.removeEventListener('load', onEpubContentLoad);
      for (const doc of contentDocumentsRef.current) doc.removeEventListener('keydown', onKeyDown);
      contentDocumentsRef.current.clear();
    };
  }, [book.format]);

  async function toggleBookmark(): Promise<void> {
    if (bookmarks.some((item) => item.location === currentLocation)) {
      const existing = bookmarks.find((item) => item.location === currentLocation)!;
      await removeBookmark(existing.id);
    } else {
      const label = book.format === 'txt' ? chapter?.title ?? book.title : toc.find((item) => item.href === currentLocation)?.label ?? book.title;
      await addBookmark(book.id, label, currentLocation || textLocation(chapterIndex, 0));
    }
    setBookmarks(await listBookmarks(book.id));
  }

  const isBookmarked = bookmarks.some((item) => item.location === currentLocation && Boolean(currentLocation));

  return <section className={`reader-screen theme-${preferences.theme}`} style={{ '--paper': bg, '--reader-font': `${preferences.fontSize}px` } as React.CSSProperties}>
    <header className="reader-bar">
      <button className="reader-back" onClick={() => void close()}><span>←</span> 返回书架</button>
      <div className="reader-title">{book.title}　·　{book.author}</div>
      <div className="reader-tools">
        <button className={`tool ${isBookmarked ? 'on' : ''}`} onClick={() => void toggleBookmark().catch((cause) => setError(cause instanceof Error ? cause.message : '书签操作失败'))}>⚑ 书签</button>
        <button className="tool" onClick={() => onPreferencesChange({ ...preferences, fontSize: Math.max(13, preferences.fontSize - 1) })}>A−</button>
        <button className="tool" onClick={() => onPreferencesChange({ ...preferences, fontSize: Math.min(28, preferences.fontSize + 1) })}>A＋</button>
        <select className="tool" aria-label="阅读背景" value={preferences.theme} onChange={(event) => onPreferencesChange({ ...preferences, theme: event.target.value as Preferences['theme'] })}>
          <option value="paper">暖纸色</option><option value="white">纯白</option><option value="green">护眼绿</option>
        </select>
      </div>
    </header>
    {error && <div className="reader-error" role="alert">{error}</div>}
    <div className="reader-layout">
      <aside className="reader-side toc-side"><h3>本书目录</h3>{toc.map((item, index) => <button key={`${item.href}-${index}`} className={`toc-item ${book.format === 'txt' && index === chapterIndex ? 'active' : ''}`} onClick={() => void navigate(item, index)}>{item.label}</button>)}</aside>
      <article className="reading-paper" style={{ background: bg }}>
        {book.format === 'txt' ? <>
          <div className="chapter-kicker">{chapter?.title}</div><h1>{chapter?.title}</h1>
          <div className="reading-copy txt-copy" ref={textScrollRef} onScroll={() => { if (textScrollRef.current) { locationRef.current = textLocation(chapterIndex, textScrollRef.current.scrollTop); setCurrentLocation(locationRef.current); const scroll = textScrollRef.current; const ratio = scroll.scrollHeight > scroll.clientHeight ? scroll.scrollTop / (scroll.scrollHeight - scroll.clientHeight) : 0; setProgress(Math.min(99, Math.round(((chapterIndex + ratio) / Math.max(chapters.length, 1)) * 100))); } }}>
            {paragraphs.map((paragraph, index) => <p key={index}>{paragraph.trim()}</p>)}
          </div>
          <div className="chapter-controls"><button className="secondary" disabled={chapterIndex <= 0} onClick={() => void navigate(toc[chapterIndex - 1], chapterIndex - 1)}>上一章</button><span>{chapterIndex + 1} / {chapters.length}</span><button className="secondary" disabled={chapterIndex >= chapters.length - 1} onClick={() => void navigate(toc[chapterIndex + 1], chapterIndex + 1)}>下一章</button></div>
        </> : <foliate-view ref={foliateRef} className="foliate-view" />}
        <div className="reader-page">
          <button className="page-turn" aria-label="上一页" onClick={() => void turnPage('previous')}>← 上一页</button>
          <span>{page || `阅读进度 ${progress}%`}</span>
          <span className="reader-tagline">拾页 · 为阅读留白</span>
          <button className="page-turn" aria-label="下一页" onClick={() => void turnPage('next')}>下一页 →</button>
        </div>
      </article>
      <aside className="reader-side bookmark-side"><h3>本书书签</h3>{bookmarks.length ? bookmarks.map((item) => <button className="bookmark-row" key={item.id} onClick={() => { if (book.format === 'epub') void foliateRef.current?.goTo(item.location); else { const saved = parseTextLocation(item.location); setChapterIndex(saved.chapterIndex); requestAnimationFrame(() => { if (textScrollRef.current) textScrollRef.current.scrollTop = saved.scrollTop; }); } }}><strong>{item.label}</strong><small>{new Date(item.createdAt).toLocaleString()}</small></button>) : <div className="muted-note">本书还没有书签，点击上方书签按钮添加。</div>}<h3 className="progress-heading">阅读进度</h3><div className="progress-track"><i style={{ width: `${progress}%` }} /></div><small>{progress}%</small></aside>
    </div>
  </section>;
}
