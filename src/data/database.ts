const DATABASE_NAME = 'shiye-library';
const DATABASE_VERSION = 1;

let databasePromise: Promise<IDBDatabase> | undefined;
let persistencePromise: Promise<void> | undefined;

export function getDatabase(): Promise<IDBDatabase> {
  databasePromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('books')) {
        const books = db.createObjectStore('books', { keyPath: 'id' });
        books.createIndex('sha256', 'sha256', { unique: true });
      }
      if (!db.objectStoreNames.contains('bookmarks')) {
        const bookmarks = db.createObjectStore('bookmarks', { keyPath: 'id' });
        bookmarks.createIndex('bookId', 'bookId');
      }
      if (!db.objectStoreNames.contains('preferences')) db.createObjectStore('preferences', { keyPath: 'key' });
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error('无法打开浏览器本地书库'));
    request.onblocked = () => reject(new Error('本地书库正在被其他页面使用，请关闭其他拾页标签后重试'));
  });

  persistencePromise ??= Promise.resolve().then(async () => {
    if (navigator.storage?.persist) await navigator.storage.persist();
  }).then(() => undefined).catch(() => undefined);
  return databasePromise;
}

export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('本地书库读写失败'));
  });
}

export function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('本地书库事务失败'));
    transaction.onabort = () => reject(transaction.error ?? new Error('本地书库事务已取消'));
  });
}
