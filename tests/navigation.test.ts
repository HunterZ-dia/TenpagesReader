import { describe, expect, it, vi } from 'vitest';
import { pageDirectionForKey, turnEpubPage } from '../src/reader/navigation';

describe('EPUB page navigation', () => {
  it('maps common page keys to the reader direction', () => {
    expect(pageDirectionForKey('ArrowLeft')).toBe('previous');
    expect(pageDirectionForKey('PageUp')).toBe('previous');
    expect(pageDirectionForKey('ArrowRight')).toBe('next');
    expect(pageDirectionForKey('PageDown')).toBe('next');
    expect(pageDirectionForKey(' ')).toBe('next');
    expect(pageDirectionForKey('Enter')).toBeNull();
  });

  it('turns to the previous page through Foliate', async () => {
    const view = { goLeft: vi.fn().mockResolvedValue(undefined), goRight: vi.fn().mockResolvedValue(undefined) };

    await turnEpubPage(view, 'previous');

    expect(view.goLeft).toHaveBeenCalledOnce();
    expect(view.goRight).not.toHaveBeenCalled();
  });

  it('turns to the next page through Foliate', async () => {
    const view = { goLeft: vi.fn().mockResolvedValue(undefined), goRight: vi.fn().mockResolvedValue(undefined) };

    await turnEpubPage(view, 'next');

    expect(view.goRight).toHaveBeenCalledOnce();
    expect(view.goLeft).not.toHaveBeenCalled();
  });
});
