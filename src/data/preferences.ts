import type { Preferences, ReadingTheme } from '../domain/models';
import { getDatabase } from './database';

const defaults: Preferences = { fontSize: 16, theme: 'paper' };

export async function loadPreferences(): Promise<Preferences> {
  const db = await getDatabase();
  const rows = await db.select<{ key: string; value: string }[]>('SELECT key, value FROM preferences');
  const values = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  const theme = values.theme as ReadingTheme;
  return {
    fontSize: Math.max(13, Math.min(28, Number(values.fontSize) || defaults.fontSize)),
    theme: ['paper', 'white', 'green'].includes(theme) ? theme : defaults.theme,
  };
}

export async function savePreference(key: keyof Preferences, value: string | number): Promise<void> {
  const db = await getDatabase();
  await db.execute('INSERT INTO preferences (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, String(value)]);
}
