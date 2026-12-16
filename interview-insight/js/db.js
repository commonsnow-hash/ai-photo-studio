/* ==========================================================================
   IndexedDB 存储层
   仅保存：会话元数据、特征序列、管线检查点、报告配置。
   不保存任何视频帧、截图或原始音视频。
   ========================================================================== */

const DB_NAME = 'interview-insight';
const DB_VERSION = 1;
const STORES = ['sessions', 'features', 'checkpoints', 'reports'];

const memory = {
  sessions: new Map(),
  features: new Map(),
  checkpoints: [],
  reports: new Map(),
};

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (!('indexedDB' in window)) {
      resolve(null);
      return;
    }
    let request;
    try {
      request = window.indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      STORES.forEach((name) => {
        if (!db.objectStoreNames.contains(name)) {
          if (name === 'checkpoints') {
            const store = db.createObjectStore(name, { keyPath: 'id', autoIncrement: true });
            store.createIndex('sessionId', 'sessionId', { unique: false });
          } else {
            db.createObjectStore(name, { keyPath: 'id' });
          }
        }
      });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return dbPromise;
}

function tx(db, store, mode, run) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const objectStore = transaction.objectStore(store);
    let request;
    try {
      request = run(objectStore);
    } catch (error) {
      reject(error);
      return;
    }
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

export async function saveSession(analysis, features) {
  const db = await openDb();
  const { faceTrack, ...meta } = analysis;
  const featureDoc = {
    ...features,
    id: analysis.id,
    faceTrack: faceTrack || features?.faceTrack || null,
  };
  if (!db) {
    memory.sessions.set(analysis.id, meta);
    memory.features.set(analysis.id, featureDoc);
    return;
  }
  await tx(db, 'sessions', 'readwrite', (store) => store.put(meta));
  await tx(db, 'features', 'readwrite', (store) => store.put(featureDoc));
}

export async function getSession(id) {
  if (!id) return null;
  const db = await openDb();
  if (!db) {
    const meta = memory.sessions.get(id);
    const features = memory.features.get(id);
    return meta ? { ...meta, faceTrack: features?.faceTrack || null } : null;
  }
  const meta = await tx(db, 'sessions', 'readonly', (store) => store.get(id));
  if (!meta) return null;
  const features = await tx(db, 'features', 'readonly', (store) => store.get(id));
  return { ...meta, faceTrack: features?.faceTrack || meta.faceTrack || null };
}

export async function getFeatures(id) {
  if (!id) return null;
  const db = await openDb();
  if (!db) return memory.features.get(id) || null;
  return tx(db, 'features', 'readonly', (store) => store.get(id));
}

export async function deleteAllSessions() {
  const db = await openDb();
  if (!db) {
    memory.sessions.clear();
    memory.features.clear();
    memory.checkpoints = [];
    return;
  }
  await Promise.all([
    tx(db, 'sessions', 'readwrite', (store) => store.clear()),
    tx(db, 'features', 'readwrite', (store) => store.clear()),
    tx(db, 'checkpoints', 'readwrite', (store) => store.clear()),
  ]);
}

export async function saveCheckpoint(sessionId, entry) {
  const record = {
    sessionId,
    stage: entry.stage,
    payload: entry.payload || null,
    createdAt: new Date().toISOString(),
  };
  const db = await openDb();
  if (!db) {
    memory.checkpoints.push(record);
    return;
  }
  await tx(db, 'checkpoints', 'readwrite', (store) => store.add(record));
}

export async function getCheckpoints(sessionId) {
  const db = await openDb();
  if (!db) return memory.checkpoints.filter((item) => item.sessionId === sessionId);
  const store = db.transaction('checkpoints', 'readonly').objectStore('checkpoints');
  return new Promise((resolve) => {
    const request = store.index('sessionId').getAll(sessionId);
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => resolve([]);
  });
}

export async function saveReportDoc(report) {
  const db = await openDb();
  if (!db) {
    memory.reports.set(report.id, report);
    return;
  }
  await tx(db, 'reports', 'readwrite', (store) => store.put(report));
}

export async function getReportDoc(id) {
  if (!id) return null;
  const db = await openDb();
  if (!db) return memory.reports.get(id) || null;
  return tx(db, 'reports', 'readonly', (store) => store.get(id));
}
