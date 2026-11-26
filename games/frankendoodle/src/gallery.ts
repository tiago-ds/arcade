// The gallery: every creature, kept on this device in the browser's own
// database. Nothing leaves the device. If the database is blocked (some
// private windows), the game still plays and the gallery says so.

export type Saved = {
    id?: number;
    name: string;
    players: string[];
    created: number;
    png: Blob;
};

const DB = "frankendoodle";
const STORE = "creatures";

let opening: Promise<IDBDatabase | null> | null = null;

const open = (): Promise<IDBDatabase | null> => {
    opening ??= new Promise((resolve) => {
        try {
            const request = indexedDB.open(DB, 1);
            request.onupgradeneeded = () =>
                request.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
            request.onblocked = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
    return opening;
};

const run = async <T>(
    mode: IDBTransactionMode,
    work: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | null> => {
    const db = await open();
    if (!db) return null;
    return new Promise((resolve) => {
        try {
            const request = work(db.transaction(STORE, mode).objectStore(STORE));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
};

export const available = async (): Promise<boolean> => (await open()) !== null;

// Adds a creature, or replaces it when it already has an id. Returns its id.
export const save = async (creature: Saved): Promise<number | null> =>
    (await run("readwrite", (store) => store.put(creature))) as number | null;

export const list = async (): Promise<Saved[]> => {
    const all = (await run("readonly", (store) => store.getAll() as IDBRequest<Saved[]>)) ?? [];
    return all.sort((a, b) => b.created - a.created);
};

export const count = async (): Promise<number> =>
    (await run("readonly", (store) => store.count())) ?? 0;

export const remove = async (id: number): Promise<void> => {
    await run("readwrite", (store) => store.delete(id));
};
