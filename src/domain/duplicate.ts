import type { Book } from './models';

export function findDuplicateByHash(books: Pick<Book, 'id' | 'sha256'>[], sha256: string): string | null {
  return books.find((book) => book.sha256 === sha256)?.id ?? null;
}
