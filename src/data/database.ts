import Database from '@tauri-apps/plugin-sql';

let databasePromise: Promise<Database> | undefined;

export function getDatabase(): Promise<Database> {
  databasePromise ??= Database.load('sqlite:library.db');
  return databasePromise;
}
