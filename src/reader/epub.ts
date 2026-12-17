import { makeBook } from 'foliate-js/view.js';
import { metadataText } from './foliate';

export async function inspectEpub(bytes: Uint8Array, fileName: string): Promise<{ title: string; author: string; cover: Uint8Array | null }> {
  const file = new File([bytes], fileName, { type: 'application/epub+zip' });
  const book = await makeBook(file);
  const coverBlob = await book.getCover?.();
  return {
    title: metadataText(book.metadata?.title) || fileName.replace(/\.epub$/i, ''),
    author: metadataText(book.metadata?.author) || '未知作者',
    cover: coverBlob ? new Uint8Array(await coverBlob.arrayBuffer()) : null,
  };
}
