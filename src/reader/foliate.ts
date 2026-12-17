import 'foliate-js/view.js';
import type { TocItem } from '../domain/models';

export interface FoliateLocation extends Event {
  detail: { cfi?: string; fraction?: number; index?: number; location?: { current?: number; total?: number } };
}

export interface FoliateView extends HTMLElement {
  book: {
    metadata?: { title?: string | Record<string, string>; author?: string | string[] | { name?: string }[] };
    toc?: FoliateToc[];
    getCover?: () => Promise<Blob | null>;
  };
  renderer: HTMLElement & { setStyles?: (styles: string) => void; setAttribute(name: string, value: string): void };
  open(file: File): Promise<void>;
  goTo(target: string): Promise<unknown>;
  goLeft(): Promise<unknown>;
  goRight(): Promise<unknown>;
  close?: () => void;
}

export interface FoliateToc { label?: string; href: string; subitems?: FoliateToc[] }

declare global {
  interface HTMLElementTagNameMap { 'foliate-view': FoliateView }
}

export function flattenToc(items: FoliateToc[], depth = 0): TocItem[] {
  return items.flatMap((item) => {
    const label = typeof item.label === 'string' ? item.label : '章节';
    const nested = item.subitems?.length ? flattenToc(item.subitems, depth + 1) : undefined;
    return [{ label: `${'　'.repeat(depth)}${label}`, href: item.href, children: nested }];
  });
}

export function metadataText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(metadataText).filter(Boolean).join('、');
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    if (typeof object.name === 'string') return object.name;
    const first = Object.values(object)[0];
    return typeof first === 'string' ? first : '';
  }
  return '';
}
