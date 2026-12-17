declare module 'foliate-js/view.js' {
  export function makeBook(file: File): Promise<{
    metadata?: { title?: string | Record<string, string>; author?: string | string[] | { name?: string }[] };
    toc?: Array<{ label?: string; href: string; subitems?: Array<{ label?: string; href: string }> }>;
    getCover?: () => Promise<Blob | null>;
  }>;
}
