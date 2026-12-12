/**
 * Guest attachment bytes (ADR 0007, ADR 0009).
 *
 * Guest files live in IndexedDB in this browser, so they survive a reload.
 * Metadata (name, type, size, extracted text) lives in the guest state
 * next to the entry, with the same schema the account path uses.
 */

const DB_NAME = "symposium-guest-files";
const STORE = "files";
const VERSION = 1;

type FileRow = { id: string; blob: Blob; name: string; mimeType: string };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function tx<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const done = db.transaction(STORE, mode);
        const request = run(done.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        done.oncomplete = () => db.close();
        done.onerror = () => reject(done.error);
      }),
  );
}

/** Store or replace one file's bytes. */
export async function putGuestFile(row: FileRow): Promise<void> {
  await tx("readwrite", (store) => store.put(row));
}

/** Read one file's bytes, or null when it is not stored. */
export async function getGuestFile(id: string): Promise<Blob | null> {
  try {
    const row = await tx(
      "readonly",
      (store) => store.get(id) as IDBRequest<FileRow | undefined>,
    );
    return row?.blob ?? null;
  } catch {
    return null;
  }
}

/** Remove one file's bytes. */
export async function deleteGuestFile(id: string): Promise<void> {
  try {
    await tx("readwrite", (store) => store.delete(id));
  } catch {
    // A missing row is already gone. Nothing else to do.
  }
}

/** Remove every file that belongs to a deleted entry. */
export async function deleteGuestFiles(ids: string[]): Promise<void> {
  for (const id of ids) {
    await deleteGuestFile(id);
  }
}
