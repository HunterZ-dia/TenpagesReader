import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import type { Book, Bookmark, Preferences } from '../domain/models';
import { importBook, listBookmarks, listBooks, removeBook, removeBookmark } from '../data/library';
import { loadPreferences, savePreference } from '../data/preferences';
import { decodeText } from '../domain/textBook';
import { inspectEpub } from '../reader/epub';
import ReaderPane from './ReaderPane';

type View = 'home' | 'shelf' | 'bookmarks' | 'settings';
const themeNames: Record<Preferences['theme'], string> = { paper: '暖纸色', white: '纯白', green: '护眼绿' };

function formatDate(value: number | null): string {
  if (!value) return '尚未阅读';
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(value);
}

export default function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [preferences, setPreferences] = useState<Preferences>({ fontSize: 16, theme: 'paper' });
  const [view, setView] = useState<View>('home');
  const [currentBook, setCurrentBook] = useState<Book | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'reading' | 'finished'>('all');
  const [importOpen, setImportOpen] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const [dropActive, setDropActive] = useState(false);

  const refresh = useCallback(async () => {
    const [nextBooks, nextBookmarks, nextPreferences] = await Promise.all([listBooks(), listBookmarks(), loadPreferences()]);
    setBooks(nextBooks); setBookmarks(nextBookmarks); setPreferences(nextPreferences);
  }, []);

  useEffect(() => { void refresh().catch((cause) => setError(`无法打开本地书库：${cause instanceof Error ? cause.message : '数据库初始化失败'}`)); }, [refresh]);

  const filteredBooks = useMemo(() => books.filter((book) => {
    const matchesText = `${book.title}${book.author}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
    const matchesFilter = filter === 'all' || (filter === 'finished' ? book.progress >= 100 : book.progress < 100);
    return matchesText && matchesFilter;
  }), [books, filter, query]);

  function notify(message: string): void { setToast(message); window.setTimeout(() => setToast(''), 2500); }

  async function openBook(book: Book): Promise<void> {
    setCurrentBook(book); setView('home');
  }

  async function importFiles(files: FileList | File[]): Promise<void> {
    const selected = Array.from(files);
    if (!selected.length) return;
    setImportBusy(true); setError('');
    try {
      for (const file of selected) {
        const format = file.name.toLowerCase().endsWith('.epub') ? 'epub' : file.name.toLowerCase().endsWith('.txt') ? 'txt' : null;
        if (!format) throw new Error(`不支持的文件格式：${file.name}。请选择 EPUB 或 TXT。`);
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (bytes.length === 0) throw new Error(`${file.name} 是空文件。`);
        let metadata: { title: string; author: string; cover?: Uint8Array | null };
        if (format === 'epub') {
          const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
          if (!isZip) throw new Error(`${file.name} 不是有效的 EPUB 压缩文件。`);
          metadata = await inspectEpub(bytes, file.name);
        } else {
          const text = decodeText(bytes);
          const firstLine = text.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? '';
          metadata = { title: firstLine.length > 48 ? file.name.replace(/\.txt$/i, '') : firstLine || file.name.replace(/\.txt$/i, ''), author: '未知作者' };
        }
        const result = await importBook(file.name, bytes, format, metadata);
        notify(result.overwritten ? `《${result.book.title}》已覆盖，阅读记录已保留` : `《${result.book.title}》已加入书架`);
      }
      await refresh(); setImportOpen(false);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '导入失败';
      setError(message); notify(message);
    } finally {
      setImportBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>): void { if (event.currentTarget.files) void importFiles(event.currentTarget.files); }
  function onDrop(event: DragEvent<HTMLDivElement>): void { event.preventDefault(); setDropActive(false); void importFiles(event.dataTransfer.files); }

  async function deleteBook(book: Book): Promise<void> {
    if (!window.confirm(`确定从书架删除《${book.title}》吗？`)) return;
    await removeBook(book.id); await refresh(); notify('已从书架删除');
  }

  async function updatePreferences(next: Preferences): Promise<void> {
    setPreferences(next);
    await Promise.all([savePreference('fontSize', next.fontSize), savePreference('theme', next.theme)]);
  }

  async function jumpToBookmark(bookmark: Bookmark): Promise<void> {
    const book = books.find((item) => item.id === bookmark.bookId);
    if (!book) return;
    setCurrentBook(book);
    setSelectedLocation(bookmark.location);
  }

  const [selectedLocation, setSelectedLocation] = useState<string | null>(null);

  if (currentBook) return <ReaderPane book={currentBook} initialLocation={selectedLocation} preferences={preferences} onClose={() => { setCurrentBook(null); setSelectedLocation(null); void refresh(); }} onPreferencesChange={(next) => void updatePreferences(next)} />;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">拾</div><div><div className="brand-name">拾页</div><div className="brand-sub">A QUIET READING SPACE</div></div></div>
      <div className="nav-label">阅读空间</div>
      <nav className="nav" aria-label="主导航">
        <button className={view === 'home' ? 'active' : ''} onClick={() => setView('home')}><span>⌂</span>阅读概览</button>
        <button className={view === 'shelf' ? 'active' : ''} onClick={() => setView('shelf')}><span>▤</span>我的书架</button>
        <button className={view === 'bookmarks' ? 'active' : ''} onClick={() => setView('bookmarks')}><span>⚑</span>我的书签</button>
        <button className={view === 'settings' ? 'active' : ''} onClick={() => setView('settings')}><span>⚙</span>阅读设置</button>
      </nav>
      <div className="side-bottom"><div className="storage"><div className="storage-top"><span>本地藏书</span><strong>{books.length} 本</strong></div><div className="storage-bar"><i style={{ width: `${Math.min(100, books.length * 5)}%` }} /></div><small>书籍仅保存在本机</small></div><div className="profile"><div className="avatar">拾</div><div><div className="profile-name">本地读者</div><div className="profile-plan">离线阅读模式</div></div></div></div>
    </aside>
    <main className="main">
      <div className="topbar"><div className="breadcrumb">我的空间　/　{({ home: '阅读概览', shelf: '我的书架', bookmarks: '我的书签', settings: '阅读设置' } as const)[view]}</div><div className="top-actions"><label className="search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索书名或作者" aria-label="搜索书名或作者" /></label><button className="icon-btn" aria-label="导入书籍" onClick={() => setImportOpen(true)}>＋</button></div></div>
      {error && <div className="error-banner" role="alert">{error}<button onClick={() => setError('')}>×</button></div>}
      {view === 'home' && <>
        <div className="page-heading"><div><div className="eyebrow">YOUR READING SPACE</div><h1>把时间，留给好书。</h1><p>今天也为自己留一点安静的阅读时间。</p></div><button className="primary" onClick={() => setImportOpen(true)}><span className="plus">＋</span>导入书籍</button></div>
        {books[0] ? <section className="continue" role="button" tabIndex={0} onClick={() => void openBook(books[0])} onKeyDown={(event) => { if (event.key === 'Enter') void openBook(books[0]); }}><div className="continue-copy"><div className="continue-label">继续阅读</div><h2>{books[0].title}</h2><div className="continue-author">{books[0].author}　·　{books[0].progress ? `已读 ${books[0].progress}%` : '开始阅读'}</div><div className="progress-info"><span>阅读进度 {books[0].progress}%</span><span>{formatDate(books[0].lastReadAt)}</span></div><div className="progress-line"><i style={{ width: `${books[0].progress}%` }} /></div></div><div className={`continue-cover cover ${books[0].format === 'txt' ? 'garden' : 'mountain'}`}><span>{books[0].title}</span><small>{books[0].author}</small></div></section> : <div className="welcome-card"><div><div className="continue-label">欢迎来到拾页</div><h2>导入一本书，开始阅读。</h2><p>支持 EPUB 和 TXT，书籍只保存在你的电脑上。</p></div><button className="primary" onClick={() => setImportOpen(true)}>导入第一本书</button></div>}
        <div className="section-head"><h2>最近在读 <small>RECENTLY READ</small></h2><button className="text-button" onClick={() => setView('shelf')}>查看全部　→</button></div>
        <Filters filter={filter} setFilter={setFilter} />
        <BookGrid books={filteredBooks.slice(0, 5)} openBook={(book) => void openBook(book)} deleteBook={(book) => void deleteBook(book)} />
      </>}
      {view === 'shelf' && <><div className="page-heading"><div><div className="eyebrow">YOUR LIBRARY</div><h1>我的书架</h1><p>收好每一本想读、正在读和读过的书。</p></div><button className="primary" onClick={() => setImportOpen(true)}>＋ 导入书籍</button></div><Filters filter={filter} setFilter={setFilter} /><BookGrid books={filteredBooks} openBook={(book) => void openBook(book)} deleteBook={(book) => void deleteBook(book)} /></>}
      {view === 'bookmarks' && <><div className="page-heading"><div><div className="eyebrow">SAVED MOMENTS</div><h1>我的书签</h1><p>那些想要停留、稍后再回来的位置。</p></div></div><div className="all-bookmarks">{bookmarks.length ? bookmarks.map((bookmark) => <div className="bookmark-row full" key={bookmark.id}><button className="bookmark-jump" onClick={() => void jumpToBookmark(bookmark)}><strong>{bookmark.label}</strong><small>{books.find((book) => book.id === bookmark.bookId)?.title ?? '书籍已删除'} · {formatDate(bookmark.createdAt)}</small></button><button className="icon-btn small" aria-label="删除书签" onClick={async () => { await removeBookmark(bookmark.id); await refresh(); }}>×</button></div>) : <div className="empty">还没有书签，阅读时点一下书签即可收藏。</div>}</div></>}
      {view === 'settings' && <><div className="page-heading"><div><div className="eyebrow">READING PREFERENCES</div><h1>阅读设置</h1><p>按自己的习惯，调整阅读时的样子。</p></div></div><div className="settings-panel"><div className="section-head"><h2>默认字号</h2><div className="reader-size"><button onClick={() => void updatePreferences({ ...preferences, fontSize: Math.max(13, preferences.fontSize - 1) })}>A−</button><span>{preferences.fontSize} px</span><button onClick={() => void updatePreferences({ ...preferences, fontSize: Math.min(28, preferences.fontSize + 1) })}>A＋</button></div></div><div className="section-head settings-theme"><h2>阅读背景</h2><div className="theme-options">{(['paper', 'white', 'green'] as const).map((theme) => <button key={theme} className={`tool ${preferences.theme === theme ? 'on' : ''}`} onClick={() => void updatePreferences({ ...preferences, theme })}>{themeNames[theme]}</button>)}</div></div></div></>}
    </main>
    {importOpen && <div className="modal-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setImportOpen(false); }}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-head"><div><h2 id="modal-title">导入一本书</h2><p>添加 EPUB 或 TXT 文件到你的本地书架。</p></div><button className="close" onClick={() => setImportOpen(false)} aria-label="关闭">×</button></div><div className={`dropzone ${dropActive ? 'drag-active' : ''}`} onDragOver={(event) => { event.preventDefault(); setDropActive(true); }} onDragLeave={() => setDropActive(false)} onDrop={onDrop}><div className="drop-icon">＋</div><strong>选择文件，或拖到这里</strong><small>支持 EPUB、TXT 格式 · 文件不会上传</small><button className="secondary" disabled={importBusy} onClick={() => fileInput.current?.click()}>{importBusy ? '正在导入…' : '选择文件'}</button><input ref={fileInput} type="file" accept=".epub,.txt" multiple onChange={onFileChange} /></div><div className="modal-note">相同文件再次导入时将覆盖书籍文件，保留进度与书签。</div></div></div>}
    {toast && <div className="toast show" role="status">{toast}</div>}
  </div>;
}

function Filters({ filter, setFilter }: { filter: 'all' | 'reading' | 'finished'; setFilter: (filter: 'all' | 'reading' | 'finished') => void }) {
  return <div className="filters">{([['all', '全部书籍'], ['reading', '正在阅读'], ['finished', '已读完']] as const).map(([value, label]) => <button key={value} className={`filter ${filter === value ? 'active' : ''}`} onClick={() => setFilter(value)}>{label}</button>)}</div>;
}

function BookGrid({ books, openBook, deleteBook }: { books: Book[]; openBook: (book: Book) => void; deleteBook: (book: Book) => void }) {
  if (!books.length) return <div className="empty">书架还是空的，导入一本书开始阅读吧。</div>;
  return <div className="books">{books.map((book, index) => <article className="book" key={book.id}><CoverImage book={book} index={index} onClick={() => openBook(book)} /><div className="book-title" title={book.title}>{book.title}</div><div className="book-author">{book.author}</div><div className="book-meta"><span>{book.progress >= 100 ? '已读完' : `读至 ${book.progress}%`}</span><button onClick={() => deleteBook(book)} aria-label={`删除《${book.title}》`}>删除</button></div><div className="mini-progress"><i style={{ width: `${book.progress}%` }} /></div></article>)}</div>;
}

function CoverImage({ book, index, onClick }: { book: Book; index: number; onClick: () => void }) {
  const [coverUrl, setCoverUrl] = useState('');
  useEffect(() => {
    if (!book.coverBlob) { setCoverUrl(''); return; }
    const url = URL.createObjectURL(book.coverBlob);
    setCoverUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [book.coverBlob]);
  return <button className={`book-cover cover color-${index % 5}`} onClick={onClick} aria-label={`打开《${book.title}》`}>
    {coverUrl ? <img src={coverUrl} alt="" /> : <><span>{book.title}</span><small>{book.author}</small></>}
  </button>;
}
