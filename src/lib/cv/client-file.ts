import { MAX_CV_BYTES } from "../constants/options";
import { PDF_MESSAGE } from "./messages";

/** F-10 dan F-11 di klien: ukuran dan tanda berkas PDF. Null bila lolos. */
export async function checkCvFile(file: File): Promise<string | null> {
  if (file.size > MAX_CV_BYTES) return PDF_MESSAGE.terlalu_besar;
  const head = new TextDecoder("latin1").decode(await file.slice(0, 1024).arrayBuffer());
  return head.includes("%PDF-") ? null : PDF_MESSAGE.bukan_pdf;
}

// Berkas yang dipilih sebelum login disimpan di perangkat pengguna, bukan di server.
const DB_NAME = "lamar-otomatis";
const STORE = "cv";
const KEY = "menunggu";
const MAX_AGE = 24 * 60 * 60 * 1000;

function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode);
      const request = work(tx.objectStore(STORE));
      tx.oncomplete = () => {
        open.result.close();
        resolve(request.result);
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}

export const savePendingCv = (file: File) =>
  withStore("readwrite", (store) => store.put({ file, name: file.name, savedAt: Date.now() }, KEY));

/** Mengambil berkas yang menunggu, lalu menghapusnya dari perangkat. */
export async function takePendingCv(): Promise<File | null> {
  try {
    const saved = await withStore<{ file: File; savedAt: number } | undefined>("readonly", (store) => store.get(KEY));
    if (!saved) return null;
    await withStore("readwrite", (store) => store.delete(KEY));
    return Date.now() - saved.savedAt < MAX_AGE ? saved.file : null;
  } catch {
    return null;
  }
}
