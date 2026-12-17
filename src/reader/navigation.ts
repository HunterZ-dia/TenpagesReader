import type { FoliateView } from './foliate';

export type PageDirection = 'previous' | 'next';

export function pageDirectionForKey(key: string): PageDirection | null {
  if (key === 'ArrowLeft' || key === 'PageUp') return 'previous';
  if (key === 'ArrowRight' || key === 'PageDown' || key === ' ') return 'next';
  return null;
}

export function turnEpubPage(view: Pick<FoliateView, 'goLeft' | 'goRight'>, direction: PageDirection): Promise<unknown> {
  return direction === 'previous' ? view.goLeft() : view.goRight();
}
