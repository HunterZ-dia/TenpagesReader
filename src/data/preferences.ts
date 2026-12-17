import type { Preferences, ReadingTheme } from '../domain/models';
import { getDatabase, requestResult, transactionDone } from './database';

const defaults: Preferences = { fontSize: 16, theme: 'paper' };

export async function loadPreferences(): Promise<Preferences> {
  const db = await getDatabase();
  const store = db.transaction('preferences', 'readonly').objectStore('preferences');
  const [fontSize, theme] = await Promise.all([
    requestResult<{ key: string; value: string } | undefined>(store.get('fontSize')),
    requestResult<{ key: string; value: string } | undefined>(store.get('theme')),
  ]);
  const selectedTheme = theme?.value as ReadingTheme;
  return {
    fontSize: Math.max(13, Math.min(28, Number(fontSize?.value) || defaults.fontSize)),
    theme: ['paper', 'white', 'green'].includes(selectedTheme) ? selectedTheme : defaults.theme,
  };
}

export async function savePreference(key: keyof Preferences, value: string | number): Promise<void> {
  const db = await getDatabase();
  const transaction = db.transaction('preferences', 'readwrite');
  transaction.objectStore('preferences').put({ key, value: String(value) });
  await transactionDone(transaction);
}
