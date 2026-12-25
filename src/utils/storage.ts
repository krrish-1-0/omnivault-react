import type { VaultFolder, VaultItem, WorkspaceState } from '../types/vault';

const DB_NAME = 'omnivault_react_db';
const DB_VERSION = 1;
const STORE_STATE = 'workspace';
const STATE_KEY = 'root_v4';
const LOCAL_FALLBACK_KEY = 'omnivault_react_workspace_v4';
export const SYNC_CHANNEL_NAME = 'omnivault_react_live_sync';
const CLOUD_SYNC_URL = 'https://omnivault-sync.krrishkaptan.workers.dev/state';

let cloudPushTimer: ReturnType<typeof setTimeout> | null = null;
let pendingCloudState: WorkspaceState | null = null;

export function getVaultKey(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('vault');
    if (v && v.trim()) return v.trim();
  } catch {
    // ignore
  }
  return 'default';
}

export function getVaultSyncUrl(key?: string): string {
  const vault = (key || getVaultKey()).trim() || 'default';
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('vault', vault);
  return url.toString();
}

async function fetchCloudState(): Promise<WorkspaceState | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${CLOUD_SYNC_URL}?vault=${encodeURIComponent(getVaultKey())}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = (await res.json()) as { found?: boolean; state?: WorkspaceState | null };
    if (data?.found && data.state && Array.isArray(data.state.items)) {
      return data.state;
    }
  } catch {
    // Offline or unreachable — fall back gracefully to local copy
  }
  return null;
}

function flushCloudPush(): void {
  if (!pendingCloudState) return;
  const payload = pendingCloudState;
  pendingCloudState = null;
  try {
    void fetch(`${CLOUD_SYNC_URL}?vault=${encodeURIComponent(getVaultKey())}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // ignore network errors; local copy is already saved
    });
  } catch {
    // ignore
  }
}

function scheduleCloudPush(state: WorkspaceState): void {
  pendingCloudState = state;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    cloudPushTimer = null;
    flushCloudPush();
  }, 800);
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (pendingCloudState) flushCloudPush();
  });
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createStarterState(): WorkspaceState {
  const now = Date.now();
  const folderWorkId = generateId('fld');
  const folderFinanceId = generateId('fld');

  const folders: VaultFolder[] = [
    { id: folderWorkId, name: 'Projects', color: '#4c8dff', createdAt: now },
    { id: folderFinanceId, name: 'Finance', color: '#10b981', createdAt: now },
  ];

  const items: VaultItem[] = [
    {
      id: generateId('item'),
      title: 'Welcome to OmniVault',
      content: `# Welcome to OmniVault\n\nEverything you write, paste, sketch, or upload **saves automatically** on this device and syncs live across tabs.\n\n## Quick tips\n- [x] Instant IndexedDB + cloud backup\n- [x] Clean reading, board, and insights views\n- [ ] Drag any card onto a sidebar folder to organize it\n- [ ] Press Ctrl+K to jump anywhere fast`,
      type: 'note',
      category: 'Documents & Notes',
      folderId: folderWorkId,
      tags: ['guide'],
      starred: true,
      pinned: true,
      trashed: false,
      versions: [],
      createdAt: now - 30000,
      updatedAt: now - 10000,
    },
    {
      id: generateId('item'),
      title: 'Monthly Budget Tracker',
      content: `Category,Planned,Actual,Status\nHousing,1200,1200,Paid\nGroceries,450,410,Under Budget\nUtilities,180,195,Over Budget\nSavings,600,600,Completed`,
      type: 'csv',
      category: 'Finance & Records',
      folderId: folderFinanceId,
      tags: ['budget', 'csv'],
      starred: true,
      pinned: false,
      trashed: false,
      versions: [],
      createdAt: now - 25000,
      updatedAt: now - 15000,
    },
    {
      id: generateId('item'),
      title: 'Weekly Sprint Checklist',
      content: `# Weekly Sprint Tasks\n\n- [x] Set up OmniVault workspace\n- [ ] Record a quick voice note\n- [ ] Sketch an idea in the Sketchpad\n- [ ] Export a backup ZIP or PDF report`,
      type: 'note',
      category: 'Tasks & Plans',
      folderId: folderWorkId,
      tags: ['sprint', 'tasks'],
      starred: false,
      pinned: false,
      trashed: false,
      versions: [],
      createdAt: now - 20000,
      updatedAt: now - 18000,
    },
  ];

  return {
    version: 4,
    items,
    folders,
    prefs: {
      theme: 'dark',
      viewMode: 'grid',
      sortBy: 'updated',
      activeNav: 'all',
    },
    lastSyncedAt: now,
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readLocalState(): Promise<WorkspaceState | null> {
  try {
    const db = await openDB();
    const record = await new Promise<{ key: string; value: WorkspaceState } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_STATE, 'readonly');
        const req = tx.objectStore(STORE_STATE).get(STATE_KEY);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }
    );
    if (record?.value && Array.isArray(record.value.items)) {
      return record.value;
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export async function loadWorkspaceState(): Promise<WorkspaceState> {
  const local = await readLocalState();
  const cloud = await fetchCloudState();

  if (local && cloud) {
    // Prefer whichever copy has the newer timestamp
    return (cloud.lastSyncedAt || 0) >= (local.lastSyncedAt || 0) ? cloud : local;
  }
  if (cloud) {
    await saveWorkspaceState(cloud, { skipCloud: true });
    return cloud;
  }
  if (local) {
    return local;
  }

  const starter = createStarterState();
  await saveWorkspaceState(starter);
  return starter;
}

export async function saveWorkspaceState(
  state: WorkspaceState,
  options?: { skipCloud?: boolean }
): Promise<void> {
  try {
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors on localStorage fallback
  }

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_STATE, 'readwrite');
      tx.objectStore(STORE_STATE).put({ key: STATE_KEY, value: state });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }

  if (!options?.skipCloud) {
    scheduleCloudPush(state);
  }
}

export function encodeShareHash(payload: unknown): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeShareHash(hashStr: string): unknown | null {
  try {
    const clean = hashStr.replace(/^#share=/, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  } catch {
    return null;
  }
}
