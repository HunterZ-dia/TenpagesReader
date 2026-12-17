CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '未知作者',
  format TEXT NOT NULL CHECK (format IN ('epub', 'txt')),
  filePath TEXT NOT NULL,
  coverPath TEXT,
  sha256 TEXT NOT NULL UNIQUE,
  importedAt INTEGER NOT NULL,
  lastReadAt INTEGER,
  progress REAL NOT NULL DEFAULT 0,
  lastLocation TEXT
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id TEXT PRIMARY KEY NOT NULL,
  bookId TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  location TEXT NOT NULL,
  createdAt INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS bookmarks_book_id ON bookmarks(bookId);
CREATE TABLE IF NOT EXISTS preferences (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
