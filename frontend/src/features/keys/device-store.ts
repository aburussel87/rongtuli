import { concat, type Bytes } from '@/lib/vault/bytes';
import { keysFrom, type AccountKeys } from '@/lib/vault/account-keys';

/**
 * A member's account keys on this device, in the browser's own database. They are locked with a key the browser
 * never shows to any script, so a copy of the database alone is no use.
 */
const STORE = 'keys';

interface Kept {
  userId: string;
  lock: CryptoKey;
  iv: Bytes;
  sealed: ArrayBuffer;
}

async function store<T>(mode: IDBTransactionMode, use: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('tulio-vault', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: 'userId' });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(new Error('This browser doesn’t let Tulio keep your keys. Turn off private browsing and try again.'));
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = use(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Your keys could not be stored on this device'));
    });
  } finally {
    db.close();
  }
}

export async function loadKeys(userId: string): Promise<AccountKeys | null> {
  const kept = await store<Kept | undefined>('readonly', (s) => s.get(userId) as IDBRequest<Kept | undefined>);
  if (!kept) return null;
  try {
    const seeds = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: kept.iv }, kept.lock, kept.sealed));
    return keysFrom(userId, seeds.slice(0, 32), seeds.slice(32));
  } catch {
    return null;
  }
}

export async function saveKeys(keys: AccountKeys): Promise<void> {
  const lock = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, lock, concat(keys.x, keys.ed));
  await store('readwrite', (s) => s.put({ userId: keys.userId, lock, iv, sealed } satisfies Kept));
  // The browser may otherwise clear it when the disk is full.
  void navigator.storage?.persist?.().catch(() => false);
}

/** On signing out: the next person at this computer must not find them. */
export const forgetKeys = () => store('readwrite', (s) => s.clear()).catch(() => undefined);
