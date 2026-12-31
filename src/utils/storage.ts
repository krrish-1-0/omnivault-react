import type { ItemVersion, VaultFolder, VaultItem, WorkspaceState } from '../types/vault';

const DB_NAME = 'omnivault_react_db';
const DB_VERSION = 1;
const STORE_STATE = 'workspace';
const STATE_KEY = 'root_v4';
const LOCAL_FALLBACK_KEY = 'omnivault_react_workspace_v4';
export const SYNC_CHANNEL_NAME = 'omnivault_react_live_sync';
export const CLOUD_SYNC_URL = 'https://omnivault-sync.krrishkaptan.workers.dev/state';

export type CloudSyncStatus = 'loading' | 'saving' | 'synced' | 'offline' | 'error';

export interface CloudSyncSnapshot {
  status: CloudSyncStatus;
  lastCloudSavedAt: number | null;
  lastError: string | null;
  payloadBytes: number;
  pendingChanges: boolean;
}

type SyncListener = (info: CloudSyncSnapshot) => void;

const listeners = new Set<SyncListener>();
let syncInfo: CloudSyncSnapshot = {
  status: 'loading',
  lastCloudSavedAt: null,
  lastError: null,
  payloadBytes: 0,
  pendingChanges: false,
};

let cloudPushTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;
let pendingCloudState: WorkspaceState | null = null;
let pushInFlight = false;

function emitSyncInfo(patch: Partial<CloudSyncSnapshot>): void {
  syncInfo = { ...syncInfo, ...patch };
  for (const fn of listeners) {
    try {
      fn(syncInfo);
    } catch {
      // ignore listener errors
    }
  }
}

export function getCloudSyncSnapshot(): CloudSyncSnapshot {
  return syncInfo;
}

export function isCloudSyncBusy(): boolean {
  return pushInFlight || pendingCloudState !== null || cloudPushTimer !== null;
}

export function subscribeCloudSync(listener: SyncListener): () => void {
  listeners.add(listener);
  listener(syncInfo);
  return () => {
    listeners.delete(listener);
  };
}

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

export interface CloudFetchResult {
  reachable: boolean;
  found: boolean;
  state: WorkspaceState | null;
  error?: string;
}

export async function fetchCloudState(): Promise<CloudFetchResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { reachable: false, found: false, state: null, error: 'Browser is offline' };
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    // Cache-bust query param ensures edge & browser always return the freshest DB copy
    const url = `${CLOUD_SYNC_URL}?vault=${encodeURIComponent(getVaultKey())}&_t=${Date.now()}`;
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      return {
        reachable: false,
        found: false,
        state: null,
        error: `Cloudflare returned HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as { found?: boolean; state?: WorkspaceState | null };
    if (data?.found && data.state && Array.isArray(data.state.items)) {
      return { reachable: true, found: true, state: data.state };
    }
    return { reachable: true, found: false, state: null };
  } catch (err) {
    return {
      reachable: false,
      found: false,
      state: null,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

/**
 * Push full workspace state to Cloudflare Workers KV.
 * Never sets `keepalive: true` for payloads >= 60 KB (browsers enforce a strict 64 KiB cap).
 */
export async function pushStateToCloud(
  state: WorkspaceState,
  options?: { allowKeepaliveIfSmall?: boolean }
): Promise<{ ok: boolean; bytes: number; error?: string }> {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json).length;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    emitSyncInfo({
      status: 'offline',
      lastError: 'Offline — saved locally, will auto-sync when online',
      payloadBytes: bytes,
      pendingChanges: true,
    });
    return { ok: false, bytes, error: 'Offline' };
  }

  const useKeepalive = Boolean(options?.allowKeepaliveIfSmall) && bytes < 60_000;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(`${CLOUD_SYNC_URL}?vault=${encodeURIComponent(getVaultKey())}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: json,
      ...(useKeepalive ? { keepalive: true } : {}),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const msg = `Cloudflare HTTP ${res.status}${errText ? `: ${errText.slice(0, 80)}` : ''}`;
      emitSyncInfo({
        status: 'error',
        lastError: msg,
        payloadBytes: bytes,
        pendingChanges: true,
      });
      return { ok: false, bytes, error: msg };
    }

    const now = Date.now();
    retryAttempt = 0;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    emitSyncInfo({
      status: pendingCloudState ? 'saving' : 'synced',
      lastCloudSavedAt: now,
      lastError: null,
      payloadBytes: bytes,
      pendingChanges: Boolean(pendingCloudState),
    });
    return { ok: true, bytes };
  } catch (err) {
    clearTimeout(timeout);
    const msg = err instanceof Error ? err.message : 'Cloud sync network error';
    emitSyncInfo({
      status: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error',
      lastError: msg,
      payloadBytes: bytes,
      pendingChanges: true,
    });
    return { ok: false, bytes, error: msg };
  }
}

function scheduleRetry(): void {
  if (retryTimer || !pendingCloudState) return;
  const delays = [1500, 4000, 10000, 20000];
  const delay = delays[Math.min(retryAttempt, delays.length - 1)];
  retryAttempt += 1;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flushCloudPush();
  }, delay);
}

export async function flushCloudPush(options?: {
  allowKeepaliveIfSmall?: boolean;
}): Promise<boolean> {
  if (!pendingCloudState) return true;
  if (pushInFlight) return false;

  pushInFlight = true;
  const payload = pendingCloudState;
  pendingCloudState = null;

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  emitSyncInfo({
    status: 'saving',
    payloadBytes: jsonBytes,
    pendingChanges: true,
  });

  const result = await pushStateToCloud(payload, options);
  pushInFlight = false;

  if (!result.ok) {
    if (!pendingCloudState) {
      pendingCloudState = payload;
    }
    scheduleRetry();
    return false;
  }

  if (pendingCloudState) {
    return flushCloudPush();
  }

  return true;
}

function scheduleCloudPush(state: WorkspaceState, immediate = false): void {
  pendingCloudState = state;
  const bytes = new TextEncoder().encode(JSON.stringify(state)).length;
  emitSyncInfo({
    status: 'saving',
    payloadBytes: bytes,
    pendingChanges: true,
  });

  if (cloudPushTimer) {
    clearTimeout(cloudPushTimer);
    cloudPushTimer = null;
  }

  if (immediate) {
    void flushCloudPush();
    return;
  }

  cloudPushTimer = setTimeout(() => {
    cloudPushTimer = null;
    void flushCloudPush();
  }, 450);
}

export async function forceCloudSyncNow(state: WorkspaceState): Promise<boolean> {
  if (cloudPushTimer) {
    clearTimeout(cloudPushTimer);
    cloudPushTimer = null;
  }
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  pendingCloudState = state;
  return flushCloudPush();
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    retryAttempt = 0;
    if (pendingCloudState) {
      void flushCloudPush();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && pendingCloudState) {
      if (cloudPushTimer) {
        clearTimeout(cloudPushTimer);
        cloudPushTimer = null;
      }
      void flushCloudPush({ allowKeepaliveIfSmall: true });
    }
  });

  window.addEventListener('beforeunload', (e) => {
    if (pendingCloudState || pushInFlight) {
      if (cloudPushTimer) {
        clearTimeout(cloudPushTimer);
        cloudPushTimer = null;
      }
      void flushCloudPush({ allowKeepaliveIfSmall: true });
      e.preventDefault();
      e.returnValue = '';
    }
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
    { id: folderWorkId, name: 'Projects', color: '#4c8dff', icon: 'rocket', parentId: null, createdAt: now, updatedAt: now },
    { id: folderFinanceId, name: 'Finance', color: '#10b981', icon: 'wallet', parentId: null, createdAt: now, updatedAt: now },
  ];

  const items: VaultItem[] = [
    {
      id: generateId('item'),
      title: 'Welcome to OmniVault',
      content: `# Welcome to OmniVault\n\nEverything you write, edit, move, or delete **syncs automatically** with Cloudflare KV across all your devices.`,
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
    deletedItemIds: {},
    deletedFolderIds: {},
    lastSyncedAt: now,
  };
}

function mergeVersions(a: ItemVersion[] = [], b: ItemVersion[] = []): ItemVersion[] {
  const byId = new Map<string, ItemVersion>();
  for (const v of [...a, ...b]) {
    if (!v?.id) continue;
    if (!byId.has(v.id)) byId.set(v.id, v);
  }
  return Array.from(byId.values())
    .sort((x, y) => (y.savedAt || 0) - (x.savedAt || 0))
    .slice(0, 25);
}

/**
 * Compute a lightweight structural signature so background polling only updates React
 * state when actual items, folders, or tombstones changed (zero flicker while typing).
 */
export function computeDataSignature(state: WorkspaceState): string {
  const itemPart = [...(state.items || [])]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(
      (i) =>
        `${i.id}:${i.updatedAt}:${i.trashed ? 1 : 0}:${i.folderId || ''}:${i.starred ? 1 : 0}:${i.pinned ? 1 : 0}:${i.title.length}:${i.content.length}`
    )
    .join('|');
  const folderPart = [...(state.folders || [])]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((f) => `${f.id}:${f.updatedAt || f.createdAt}:${f.parentId || ''}:${f.name}:${f.color}:${f.icon || ''}`)
    .join('|');
  const delItems = Object.keys(state.deletedItemIds || {}).sort().join(',');
  const delFolders = Object.keys(state.deletedFolderIds || {}).sort().join(',');
  return `${itemPart}##${folderPart}##${delItems}##${delFolders}`;
}

/**
 * Non-destructive two-way merge between local and cloud states with STRICT delete tombstones.
 * - Permanent deletes (deletedItemIds / deletedFolderIds) ALWAYS win across devices regardless of clock skew.
 * - Edits, moves, renames, trash, and restore pick the newest `updatedAt` per item/folder.
 * - New items/folders created on either device are always preserved.
 */
export function mergeWorkspaceStates(
  local: WorkspaceState,
  cloud: WorkspaceState
): { merged: WorkspaceState; localHadUniqueData: boolean; remoteChangedLocal: boolean } {
  const deletedItemIds: Record<string, number> = {
    ...(cloud.deletedItemIds || {}),
  };
  let localHadUniqueData = false;
  for (const [id, ts] of Object.entries(local.deletedItemIds || {})) {
    if (!deletedItemIds[id]) localHadUniqueData = true;
    deletedItemIds[id] = Math.max(deletedItemIds[id] || 0, ts);
  }

  const deletedFolderIds: Record<string, number> = {
    ...(cloud.deletedFolderIds || {}),
  };
  for (const [id, ts] of Object.entries(local.deletedFolderIds || {})) {
    if (!deletedFolderIds[id]) localHadUniqueData = true;
    deletedFolderIds[id] = Math.max(deletedFolderIds[id] || 0, ts);
  }

  // Merge folders by ID (tombstoned folders are ALWAYS deleted everywhere)
  const folderMap = new Map<string, VaultFolder>();
  for (const f of cloud.folders || []) {
    if (deletedFolderIds[f.id]) continue;
    folderMap.set(f.id, f);
  }

  for (const f of local.folders || []) {
    if (deletedFolderIds[f.id]) continue;
    const existing = folderMap.get(f.id);
    const fTs = f.updatedAt || f.createdAt || 0;
    if (!existing) {
      folderMap.set(f.id, f);
      localHadUniqueData = true;
    } else {
      const existingTs = existing.updatedAt || existing.createdAt || 0;
      if (fTs > existingTs) {
        folderMap.set(f.id, f);
        localHadUniqueData = true;
      }
    }
  }

  // Merge items by ID (tombstoned items are ALWAYS deleted everywhere)
  const itemMap = new Map<string, VaultItem>();
  for (const it of cloud.items || []) {
    if (deletedItemIds[it.id]) continue;
    itemMap.set(it.id, it);
  }

  for (const it of local.items || []) {
    if (deletedItemIds[it.id]) continue;
    const existing = itemMap.get(it.id);
    if (!existing) {
      itemMap.set(it.id, it);
      localHadUniqueData = true;
    } else {
      const localTs = it.updatedAt || it.createdAt || 0;
      const cloudTs = existing.updatedAt || existing.createdAt || 0;
      const versions = mergeVersions(it.versions, existing.versions);
      if (localTs > cloudTs) {
        itemMap.set(it.id, { ...it, versions });
        localHadUniqueData = true;
      } else {
        itemMap.set(it.id, { ...existing, versions });
      }
    }
  }

  const prefs = local.prefs || cloud.prefs;
  const merged: WorkspaceState = {
    version: 4,
    items: Array.from(itemMap.values()),
    folders: Array.from(folderMap.values()),
    prefs,
    deletedItemIds,
    deletedFolderIds,
    lastSyncedAt: Math.max(local.lastSyncedAt || 0, cloud.lastSyncedAt || 0),
  };

  const remoteChangedLocal = computeDataSignature(local) !== computeDataSignature(merged);
  return { merged, localHadUniqueData, remoteChangedLocal };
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

export async function readLocalState(): Promise<WorkspaceState | null> {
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

export async function saveLocalOnly(state: WorkspaceState): Promise<void> {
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
}

export async function loadWorkspaceState(): Promise<WorkspaceState> {
  emitSyncInfo({ status: 'loading', lastError: null });
  const [local, cloudRes] = await Promise.all([readLocalState(), fetchCloudState()]);

  if (local && cloudRes.found && cloudRes.state) {
    const { merged, localHadUniqueData } = mergeWorkspaceStates(local, cloudRes.state);
    const bytes = new TextEncoder().encode(JSON.stringify(merged)).length;
    await saveLocalOnly(merged);
    if (localHadUniqueData) {
      scheduleCloudPush(merged, true);
    } else {
      emitSyncInfo({
        status: 'synced',
        lastCloudSavedAt: cloudRes.state.lastSyncedAt || Date.now(),
        lastError: null,
        payloadBytes: bytes,
        pendingChanges: false,
      });
    }
    return merged;
  }

  if (cloudRes.found && cloudRes.state) {
    const bytes = new TextEncoder().encode(JSON.stringify(cloudRes.state)).length;
    await saveLocalOnly(cloudRes.state);
    emitSyncInfo({
      status: 'synced',
      lastCloudSavedAt: cloudRes.state.lastSyncedAt || Date.now(),
      lastError: null,
      payloadBytes: bytes,
      pendingChanges: false,
    });
    return cloudRes.state;
  }

  if (local) {
    const bytes = new TextEncoder().encode(JSON.stringify(local)).length;
    if (cloudRes.reachable && !cloudRes.found) {
      scheduleCloudPush(local, true);
    } else {
      emitSyncInfo({
        status: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error',
        lastError: cloudRes.error || 'Could not reach Cloudflare — using local copy',
        payloadBytes: bytes,
        pendingChanges: true,
      });
      pendingCloudState = local;
      scheduleRetry();
    }
    return local;
  }

  const starter = createStarterState();
  await saveLocalOnly(starter);
  if (cloudRes.reachable && !cloudRes.found) {
    scheduleCloudPush(starter, true);
  } else {
    emitSyncInfo({
      status: 'offline',
      lastError: cloudRes.error || 'Cloudflare unreachable — starter mode only',
      payloadBytes: 0,
      pendingChanges: false,
    });
  }
  return starter;
}

export async function saveWorkspaceState(
  state: WorkspaceState,
  options?: { skipCloud?: boolean; immediate?: boolean }
): Promise<void> {
  await saveLocalOnly(state);

  if (!options?.skipCloud) {
    scheduleCloudPush(state, Boolean(options?.immediate));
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
