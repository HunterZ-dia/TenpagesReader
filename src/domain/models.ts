export type BookFormat = 'epub' | 'txt';
export type ReadingTheme = 'paper' | 'white' | 'green';

export interface Book {
  id: string;
  title: string;
  author: string;
  format: BookFormat;
  filePath: string;
  coverPath: string | null;
  sha256: string;
  importedAt: number;
  lastReadAt: number | null;
  progress: number;
  lastLocation: string | null;
}

export interface Bookmark {
  id: string;
  bookId: string;
  label: string;
  location: string;
  createdAt: number;
}

export interface Preferences {
  fontSize: number;
  theme: ReadingTheme;
}

export interface TocItem {
  label: string;
  href: string;
  children?: TocItem[];
}
