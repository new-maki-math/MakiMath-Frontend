import { withStorageWrite } from './storage-write-lock.js';

export const READING_DATABASE = 'MakiMath_Reading';
let database;
let pendingWrite = Promise.resolve();

export function localDay(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
}

function openDatabase() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open(READING_DATABASE, 1);
      request.onupgradeneeded = () => {
        for (const name of ['positions', 'days']) {
          request.result.createObjectStore(name, {
            keyPath: 'id'
          });
        }
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close();
          database = null;
        };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('阅读记录数据库被占用'));
    }).catch((error) => {
      database = null;
      throw error;
    });
  }
  return database;
}

// 公开版本跟随当前目录，指定的草稿、快照以及本地副本分别保留进度。
function bookKey(scope, { source, bookId, revisionId }) {
  return [scope, source, String(bookId), String(revisionId || '')];
}

function positionKey(scope, book) {
  return [...bookKey(scope, book), book.chapterSlug, book.sectionSlug];
}

function prefixRange(prefix) {
  return IDBKeyRange.bound(prefix, [...prefix, []], false, true);
}

async function readStore(name, query, single = false) {
  // 从阅读页立刻返回时，先等待离开前的最后一次保存。
  await pendingWrite;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const store = db.transaction(name).objectStore(name);
    const request = single ? store.get(query) : store.getAll(query);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function readPosition(scope, book) {
  return readStore('positions', positionKey(scope, book), true);
}

export async function readPositions(scope, book) {
  const records = await readStore('positions', prefixRange(book ? bookKey(scope, book) : [scope]));
  return records.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function readDays(scope) {
  const days = await readStore('days', prefixRange([scope]));
  return new Map(days.map(({ id, milliseconds }) => [id[1], milliseconds]));
}

// 按本地自然日划分，跨午夜时将阅读时间分到两天。
export function addReadingTime(totals, start, end) {
  while (start < end) {
    const date = new Date(start);
    const day = localDay(date);
    const until = Math.min(end, date.setHours(24, 0, 0, 0));
    totals.set(day, (totals.get(day) || 0) + (until - start));
    start = until;
  }
}

export function saveReading(scope, position, totals) {
  const write = withStorageWrite(async () => {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['positions', 'days'], 'readwrite');
      const positions = tx.objectStore('positions');
      const days = tx.objectStore('days');
      const id = positionKey(scope, position);
      const previous = positions.get(id);
      previous.onsuccess = () => {
        const last = previous.result;
        const elapsed = [...totals.values()].reduce((sum, value) => sum + value, 0);
        positions.put({
          ...(last && last.updatedAt > position.updatedAt ? last : position),
          id,
          milliseconds: (last?.milliseconds || 0) + elapsed
        });
      };
      for (const [day, duration] of totals) {
        const key = [scope, day];
        const request = days.get(key);
        request.onsuccess = () => {
          days.put({
            id: key,
            milliseconds: (request.result?.milliseconds || 0) + duration
          });
        };
      }
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error || new Error('保存阅读记录失败'));
    });
  });
  pendingWrite = write.catch(() => {});
  return write;
}
