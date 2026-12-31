import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ActiveNav,
  CategoryId,
  ItemType,
  VaultFolder,
  VaultItem,
  WorkspacePreferences,
  WorkspaceState,
} from '../types/vault';
import { FOLDER_COLORS } from '../constants/categories';
import { autoCategorize, deriveTitleFromText, inferItemType } from '../utils/categorize';
import {
  SYNC_CHANNEL_NAME,
  createStarterState,
  decodeShareHash,
  fetchCloudState,
  forceCloudSyncNow,
  generateId,
  getCloudSyncSnapshot,
  isCloudSyncBusy,
  loadWorkspaceState,
  mergeWorkspaceStates,
  saveLocalOnly,
  saveWorkspaceState,
  subscribeCloudSync,
  type CloudSyncSnapshot,
  type CloudSyncStatus,
} from '../utils/storage';

export type SyncStatus = CloudSyncStatus;

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'info' | 'success' | 'warning' | 'error';
}

export function getFolderSortRank(name: string): number {
  const n = name.trim().toLowerCase();
  const numMatch = n.match(/^(\d{1,2})\s*[-._]/);
  if (numMatch) return Number(numMatch[1]);
  if (/video|reel|short|youtube|sora|veo|runway|kling|cinema|film|clip|animation/.test(n)) return 20;
  if (/learn|study|course|tutor|education|exam|book|research|teach|podcast/.test(n)) return 21;
  if (/prompt|ai\b|gpt|gemini|claude/.test(n)) return 22;
  if (/code|script|dev|api|tech/.test(n)) return 23;
  if (/link|bookmark|web|url/.test(n)) return 24;
  if (/sheet|finance|budget|money|csv|data/.test(n)) return 25;
  if (/task|todo|check|plan|sprint/.test(n)) return 26;
  if (/media|image|photo|design|file/.test(n)) return 27;
  if (/note|doc|write|text|general|other/.test(n)) return 28;
  return 50;
}

export function sortFoldersByPriority(folders: VaultFolder[]): VaultFolder[] {
  return [...folders].sort((a, b) => {
    const ra = getFolderSortRank(a.name);
    const rb = getFolderSortRank(b.name);
    if (ra !== rb) return ra - rb;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  });
}

function inferFolderIcon(name: string): string {
  const n = name.toLowerCase();
  if (/video|reel|short|youtube|sora|veo|runway|kling|cinema|film|clip|animation/.test(n)) return 'video';
  if (/learn|study|book|course|research|tutor|teach|exam|podcast/.test(n)) return 'book';
  if (/prompt|ai|gpt|gemini|claude|idea/.test(n)) return 'lightbulb';
  if (/project|launch|app|build/.test(n)) return 'rocket';
  if (/finance|budget|money|expense|sheet|data/.test(n)) return 'wallet';
  if (/task|todo|check|plan|sprint/.test(n)) return 'check';
  if (/code|script|dev|api|tech|automation/.test(n)) return 'code';
  if (/link|web|bookmark|url/.test(n)) return 'globe';
  if (/media|image|photo|design|file/.test(n)) return 'image';
  if (/work|job|client|office/.test(n)) return 'briefcase';
  if (/note|doc|write|text/.test(n)) return 'file';
  return 'folder';
}

function classifyItemFolder(item: Pick<VaultItem, 'title' | 'content' | 'type' | 'tags'>): {
  name: string;
  color: string;
  icon: string;
} {
  const hay = `${item.title} ${item.content} ${(item.tags || []).join(' ')}`.toLowerCase();

  if (
    /\b(video|videos|veo|veo3|sora|runway|kling|pika|luma|cinematic|camera angle|camera movement|drone shot|b-roll|storyboard|reel|reels|youtube|shorts|filmmaking|scene description|motion prompt|text to video|text-to-video|image to video|image-to-video|voiceover|footage|timelapse|tracking shot|slow motion|lighting setup|3d animation|video prompt|video script)\b/.test(
      hay
    )
  ) {
    return { name: 'Video Prompts', color: '#ec4899', icon: 'video' };
  }

  if (
    /\b(learn|learning|study|studying|explain|teach|tutor|mentor|course|lesson|curriculum|roadmap|syllabus|feynman|eli5|concept|understand|quiz|flashcard|exam|revision|deep dive|breakdown|step by step|step-by-step|summarize|book summary|research prompt|learning prompt|study guide|homework|notes summary|podcast)\b/.test(
      hay
    )
  ) {
    return { name: 'Learning Prompts', color: '#10b981', icon: 'book' };
  }

  if (
    item.type === 'note' &&
    /\b(prompt|prompts|act as|system prompt|chatgpt|gpt|gemini|claude|midjourney|dall-e|persona|roleplay|generate a|write a prompt|ai assistant)\b/.test(
      hay
    )
  ) {
    return { name: 'AI Prompts', color: '#8b5cf6', icon: 'lightbulb' };
  }

  if (item.type === 'csv') return { name: 'Spreadsheets', color: '#f59e0b', icon: 'wallet' };
  if (item.type === 'code') return { name: 'Code & Scripts', color: '#6366f1', icon: 'code' };
  if (item.type === 'link') return { name: 'Links & Bookmarks', color: '#06b6d4', icon: 'globe' };
  if (item.type === 'image' || item.type === 'pdf' || item.type === 'file') {
    return { name: 'Media & Files', color: '#f43f5e', icon: 'image' };
  }
  if (/^\s*-\s*\[[ xX]\]/m.test(item.content || '')) {
    return { name: 'Tasks & Checklists', color: '#14b8a6', icon: 'check' };
  }
  return { name: 'Notes & Other', color: '#3b82f6', icon: 'file' };
}

function autoArrangeUnfiledOnly(state: WorkspaceState): {
  next: WorkspaceState;
  changed: boolean;
  movedCount: number;
} {
  let changed = false;
  let movedCount = 0;

  const nextFolders: VaultFolder[] = [...state.folders];
  const folderById = new Map(nextFolders.map((f) => [f.id, f]));

  const ensureFolder = (name: string, color: string, icon: string): string => {
    const existing = nextFolders.find(
      (f) => !f.parentId && f.name.toLowerCase().includes(name.toLowerCase())
    );
    if (existing) return existing.id;
    const now = Date.now();
    const created: VaultFolder = {
      id: generateId('fld'),
      name,
      color,
      icon,
      parentId: null,
      createdAt: now,
      updatedAt: now,
    };
    nextFolders.push(created);
    folderById.set(created.id, created);
    changed = true;
    return created.id;
  };

  const nextItems = state.items.map((item) => {
    if (item.trashed) return item;
    if (item.folderId && folderById.has(item.folderId)) return item;

    const target = classifyItemFolder(item);
    const targetId = ensureFolder(target.name, target.color, target.icon);
    changed = true;
    movedCount++;
    return { ...item, folderId: targetId, updatedAt: Date.now() };
  });

  if (!changed) return { next: state, changed: false, movedCount: 0 };

  return {
    next: {
      ...state,
      folders: nextFolders,
      items: nextItems,
      lastSyncedAt: Date.now(),
    },
    changed: true,
    movedCount,
  };
}

export function useWorkspace() {
  const [state, setState] = useState<WorkspaceState | null>(null);
  const [cloudInfo, setCloudInfo] = useState<CloudSyncSnapshot>(() => getCloudSyncSnapshot());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const tabIdRef = useRef(generateId('tab'));
  const channelRef = useRef<BroadcastChannel | null>(null);
  const stateRef = useRef<WorkspaceState | null>(null);
  const pullingRef = useRef(false);

  stateRef.current = state;
  const syncStatus: SyncStatus = cloudInfo.status;

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Subscribe to real Cloudflare sync status updates
  useEffect(() => {
    return subscribeCloudSync(setCloudInfo);
  }, []);

  // Apply theme class & meta theme-color cleanly
  useEffect(() => {
    const theme = state?.prefs.theme || 'dark';
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#f6f8fc' : '#090b10');
    }
  }, [state?.prefs.theme]);

  // Background pull & merge from Cloudflare (keeps all devices & tabs 100% identical!)
  const pullFromCloudQuietly = useCallback(async () => {
    if (pullingRef.current || isCloudSyncBusy()) return;
    const current = stateRef.current;
    if (!current) return;

    pullingRef.current = true;
    try {
      const cloudRes = await fetchCloudState();
      if (!cloudRes.found || !cloudRes.state) return;
      // Re-check busy in case user started typing while fetch was in-flight
      if (isCloudSyncBusy()) return;

      const latestLocal = stateRef.current || current;
      const { merged, localHadUniqueData, remoteChangedLocal } = mergeWorkspaceStates(
        latestLocal,
        cloudRes.state
      );

      if (remoteChangedLocal) {
        await saveLocalOnly(merged);
        setState(merged);
        try {
          channelRef.current?.postMessage({ sender: tabIdRef.current, state: merged });
        } catch {
          // ignore
        }
      }

      if (localHadUniqueData) {
        void forceCloudSyncNow(merged);
      }
    } finally {
      pullingRef.current = false;
    }
  }, []);

  // Initial load + #share= import + BroadcastChannel + 5-second live DB sync polling
  useEffect(() => {
    let active = true;

    loadWorkspaceState().then((loaded) => {
      if (!active) return;

      if (window.location.hash.startsWith('#share=')) {
        const decoded = decodeShareHash(window.location.hash) as {
          type?: string;
          item?: Partial<VaultItem>;
        } | null;
        if (decoded?.item && decoded.item.title) {
          const now = Date.now();
          const imported: VaultItem = {
            id: generateId('item'),
            title: decoded.item.title,
            content: decoded.item.content || '',
            type: (decoded.item.type as ItemType) || 'note',
            category: (decoded.item.category as CategoryId) || 'Documents & Notes',
            folderId: null,
            tags: Array.isArray(decoded.item.tags) ? decoded.item.tags : ['shared'],
            starred: false,
            pinned: false,
            trashed: false,
            versions: [],
            createdAt: now,
            updatedAt: now,
          };
          loaded = {
            ...loaded,
            items: [imported, ...loaded.items],
            lastSyncedAt: now,
          };
          void saveWorkspaceState(loaded, { immediate: true });
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
          pushToast(`Imported "${imported.title}"`, 'success');
        }
      }

      setState(loaded);
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (ev) => {
        if (ev.data?.sender !== tabIdRef.current && ev.data?.state) {
          setState(ev.data.state as WorkspaceState);
        }
      };
    }

    // Real-time live polling every 5s while tab is visible so changes/deletes mirror everywhere
    const pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullFromCloudQuietly();
      }
    }, 5000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pullFromCloudQuietly();
      }
    };
    const onFocus = () => {
      void pullFromCloudQuietly();
    };
    const onOnline = () => {
      void pullFromCloudQuietly();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);

    return () => {
      active = false;
      clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      channelRef.current?.close();
    };
  }, [pushToast, pullFromCloudQuietly]);

  const commit = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState, options?: { immediate?: boolean }) => {
      setState((prev) => {
        const base = prev || createStarterState();
        const next: WorkspaceState = {
          ...updater(base),
          lastSyncedAt: Date.now(),
        };
        void saveWorkspaceState(next, { immediate: options?.immediate });
        try {
          channelRef.current?.postMessage({ sender: tabIdRef.current, state: next });
        } catch {
          // ignore clone errors
        }
        return next;
      });
    },
    []
  );

  const syncNow = useCallback(async () => {
    const current = stateRef.current;
    if (!current) return;

    const cloudRes = await fetchCloudState();
    let targetState = current;
    if (cloudRes.found && cloudRes.state) {
      const { merged } = mergeWorkspaceStates(current, cloudRes.state);
      targetState = merged;
      await saveLocalOnly(merged);
      setState(merged);
    }

    const ok = await forceCloudSyncNow(targetState);
    if (ok) {
      pushToast('Synced with Cloudflare DB ✓', 'success');
    } else {
      pushToast('Cloudflare sync failed — saved locally & retrying', 'error');
    }
  }, [pushToast]);

  const updatePrefs = useCallback(
    (patch: Partial<WorkspacePreferences>) => {
      commit((prev) => ({
        ...prev,
        prefs: { ...prev.prefs, ...patch },
      }));
    },
    [commit]
  );

  const createItem = useCallback(
    (input: {
      title?: string;
      content: string;
      type?: ItemType;
      category?: CategoryId;
      folderId?: string | null;
      tags?: string[];
      mimeType?: string;
      fileName?: string;
      fileSize?: number;
      dataUrl?: string;
      pinned?: boolean;
      starred?: boolean;
    }): VaultItem => {
      const now = Date.now();
      const title = (input.title || '').trim() || deriveTitleFromText(input.content);
      const category =
        input.category || autoCategorize(title, input.content, input.mimeType, input.fileName);
      const type = input.type || inferItemType(title, input.content, input.mimeType, input.fileName);

      const newItem: VaultItem = {
        id: generateId('item'),
        title,
        content: input.content,
        type,
        category,
        folderId: input.folderId ?? null,
        tags: input.tags || [],
        starred: Boolean(input.starred),
        pinned: Boolean(input.pinned),
        trashed: false,
        mimeType: input.mimeType,
        fileName: input.fileName,
        fileSize: input.fileSize,
        dataUrl: input.dataUrl,
        versions: [],
        createdAt: now,
        updatedAt: now,
      };

      commit(
        (prev) => ({
          ...prev,
          items: [newItem, ...prev.items],
        }),
        { immediate: true }
      );
      return newItem;
    },
    [commit]
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<VaultItem>, snapshotLabel?: string) => {
      // Immediate cloud push for discrete metadata changes (star, pin, folder move, snapshot);
      // 450ms debounce while typing content/title.
      const isDiscrete =
        snapshotLabel !== undefined ||
        (patch.content === undefined && patch.title === undefined);

      commit(
        (prev) => ({
          ...prev,
          items: prev.items.map((item) => {
            if (item.id !== id) return item;
            const nextVersions =
              snapshotLabel !== undefined
                ? [
                    {
                      id: generateId('ver'),
                      savedAt: Date.now(),
                      title: item.title,
                      content: item.content,
                      label: snapshotLabel,
                    },
                    ...item.versions,
                  ].slice(0, 25)
                : item.versions;

            return {
              ...item,
              ...patch,
              versions: nextVersions,
              updatedAt: Date.now(),
            };
          }),
        }),
        { immediate: isDiscrete }
      );
    },
    [commit]
  );

  const toggleChecklistLine = useCallback(
    (itemId: string, lineIndex: number) => {
      commit(
        (prev) => ({
          ...prev,
          items: prev.items.map((item) => {
            if (item.id !== itemId) return item;
            const lines = item.content.split(/\r?\n/);
            const line = lines[lineIndex];
            if (line === undefined) return item;
            if (/^(\s*[-*]\s*)\[ \]/.test(line)) {
              lines[lineIndex] = line.replace(/^(\s*[-*]\s*)\[ \]/, '$1[x]');
            } else if (/^(\s*[-*]\s*)\[[xX]\]/.test(line)) {
              lines[lineIndex] = line.replace(/^(\s*[-*]\s*)\[[xX]\]/, '$1[ ]');
            }
            return { ...item, content: lines.join('\n'), updatedAt: Date.now() };
          }),
        }),
        { immediate: true }
      );
    },
    [commit]
  );

  const duplicateItem = useCallback(
    (id: string) => {
      const target = state?.items.find((i) => i.id === id);
      if (!target) return;
      const now = Date.now();
      const copy: VaultItem = {
        ...target,
        id: generateId('item'),
        title: `${target.title} (Copy)`,
        pinned: false,
        versions: [],
        createdAt: now,
        updatedAt: now,
      };
      commit(
        (prev) => ({
          ...prev,
          items: [copy, ...prev.items],
        }),
        { immediate: true }
      );
      pushToast(`Duplicated "${target.title}"`, 'success');
    },
    [commit, pushToast, state?.items]
  );

  const trashItems = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      const now = Date.now();
      commit(
        (prev) => ({
          ...prev,
          items: prev.items.map((item) =>
            idSet.has(item.id)
              ? { ...item, trashed: true, trashedAt: now, pinned: false, updatedAt: now }
              : item
          ),
        }),
        { immediate: true }
      );
      pushToast(`Moved ${ids.length} ${ids.length === 1 ? 'item' : 'items'} to Trash`, 'info');
    },
    [commit, pushToast]
  );

  const restoreItems = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      const now = Date.now();
      commit(
        (prev) => ({
          ...prev,
          items: prev.items.map((item) =>
            idSet.has(item.id)
              ? { ...item, trashed: false, trashedAt: undefined, updatedAt: now }
              : item
          ),
        }),
        { immediate: true }
      );
      pushToast(`Restored ${ids.length} ${ids.length === 1 ? 'item' : 'items'}`, 'success');
    },
    [commit, pushToast]
  );

  const permanentDeleteItems = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      const now = Date.now();
      commit(
        (prev) => {
          const nextDeleted = { ...(prev.deletedItemIds || {}) };
          for (const id of ids) nextDeleted[id] = now;
          return {
            ...prev,
            items: prev.items.filter((item) => !idSet.has(item.id)),
            deletedItemIds: nextDeleted,
          };
        },
        { immediate: true }
      );
      pushToast(`Deleted ${ids.length} ${ids.length === 1 ? 'item' : 'items'} everywhere`, 'warning');
    },
    [commit, pushToast]
  );

  const emptyTrash = useCallback(() => {
    const now = Date.now();
    commit(
      (prev) => {
        const nextDeleted = { ...(prev.deletedItemIds || {}) };
        for (const item of prev.items) {
          if (item.trashed) nextDeleted[item.id] = now;
        }
        return {
          ...prev,
          items: prev.items.filter((item) => !item.trashed),
          deletedItemIds: nextDeleted,
        };
      },
      { immediate: true }
    );
    pushToast('Trash emptied everywhere', 'info');
  }, [commit, pushToast]);

  const moveItemsToFolder = useCallback(
    (ids: string[], folderId: string | null) => {
      const idSet = new Set(ids);
      const now = Date.now();
      commit(
        (prev) => ({
          ...prev,
          items: prev.items.map((item) =>
            idSet.has(item.id) ? { ...item, folderId, updatedAt: now } : item
          ),
        }),
        { immediate: true }
      );
      const folderName = folderId
        ? state?.folders.find((f) => f.id === folderId)?.name || 'Folder'
        : 'My Drive';
      pushToast(`Moved to ${folderName}`, 'success');
    },
    [commit, pushToast, state?.folders]
  );

  const createFolder = useCallback(
    (name: string, color?: string, parentId?: string | null, icon?: string): VaultFolder => {
      const trimmed = name.trim() || 'New Folder';
      const now = Date.now();
      const folder: VaultFolder = {
        id: generateId('fld'),
        name: trimmed,
        color: color || FOLDER_COLORS[(state?.folders.length || 0) % FOLDER_COLORS.length],
        icon: icon || inferFolderIcon(trimmed),
        parentId: parentId ?? null,
        createdAt: now,
        updatedAt: now,
      };
      commit(
        (prev) => ({
          ...prev,
          folders: sortFoldersByPriority([...prev.folders, folder]),
        }),
        { immediate: true }
      );
      pushToast(`Created folder "${trimmed}"`, 'success');
      return folder;
    },
    [commit, pushToast, state?.folders.length]
  );

  const renameFolder = useCallback(
    (folderId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const now = Date.now();
      commit(
        (prev) => ({
          ...prev,
          folders: sortFoldersByPriority(
            prev.folders.map((f) =>
              f.id === folderId ? { ...f, name: trimmed, updatedAt: now } : f
            )
          ),
        }),
        { immediate: true }
      );
      pushToast(`Renamed to "${trimmed}"`, 'info');
    },
    [commit, pushToast]
  );

  const moveFolder = useCallback(
    (folderId: string, targetParentId: string | null) => {
      if (folderId === targetParentId) return;
      const currentFolders = stateRef.current?.folders || [];
      if (targetParentId) {
        let cur: string | null | undefined = targetParentId;
        let guard = 0;
        while (cur && guard < 30) {
          if (cur === folderId) {
            pushToast('Cannot move a folder inside itself', 'warning');
            return;
          }
          cur = currentFolders.find((f) => f.id === cur)?.parentId;
          guard++;
        }
      }
      const now = Date.now();
      commit(
        (prev) => ({
          ...prev,
          folders: prev.folders.map((f) =>
            f.id === folderId ? { ...f, parentId: targetParentId, updatedAt: now } : f
          ),
        }),
        { immediate: true }
      );
      const targetName = targetParentId
        ? currentFolders.find((f) => f.id === targetParentId)?.name || 'Folder'
        : 'My Drive';
      pushToast(`Moved folder to ${targetName}`, 'success');
    },
    [commit, pushToast]
  );

  const updateFolderStyle = useCallback(
    (folderId: string, patch: { color?: string; icon?: string }) => {
      const now = Date.now();
      commit(
        (prev) => ({
          ...prev,
          folders: prev.folders.map((f) =>
            f.id === folderId ? { ...f, ...patch, updatedAt: now } : f
          ),
        }),
        { immediate: true }
      );
    },
    [commit]
  );

  const arrangeUnfiledIntoFolders = useCallback(() => {
    let movedCount = 0;
    commit(
      (prev) => {
        const res = autoArrangeUnfiledOnly(prev);
        movedCount = res.movedCount;
        return res.next;
      },
      { immediate: true }
    );
    pushToast(
      movedCount > 0
        ? `Organized ${movedCount} unfiled ${movedCount === 1 ? 'item' : 'items'} into folders`
        : 'All items are already in folders',
      'success'
    );
  }, [commit, pushToast]);

  const deleteFolder = useCallback(
    (folderId: string) => {
      const now = Date.now();
      commit(
        (prev) => {
          const target = prev.folders.find((f) => f.id === folderId);
          const fallbackParent = target?.parentId ?? null;
          const nextNav: ActiveNav =
            prev.prefs.activeNav === `folder:${folderId}`
              ? fallbackParent
                ? `folder:${fallbackParent}`
                : 'all'
              : prev.prefs.activeNav;
          const nextDeletedFolders = { ...(prev.deletedFolderIds || {}), [folderId]: now };
          return {
            ...prev,
            folders: prev.folders
              .filter((f) => f.id !== folderId)
              .map((f) =>
                f.parentId === folderId ? { ...f, parentId: fallbackParent, updatedAt: now } : f
              ),
            items: prev.items.map((item) =>
              item.folderId === folderId ? { ...item, folderId: fallbackParent, updatedAt: now } : item
            ),
            deletedFolderIds: nextDeletedFolders,
            prefs: { ...prev.prefs, activeNav: nextNav },
          };
        },
        { immediate: true }
      );
      pushToast('Folder deleted everywhere (files moved to parent)', 'info');
    },
    [commit, pushToast]
  );

  const importFiles = useCallback(
    async (files: FileList | File[], targetFolderId: string | null = null) => {
      const list = Array.from(files);
      if (list.length === 0) return;

      for (const file of list) {
        const isTextLike =
          file.type.startsWith('text/') ||
          /\.(txt|md|csv|tsv|json|js|ts|tsx|jsx|py|html|css|sql|yml|yaml|xml|sh|log)$/i.test(
            file.name
          );

        if (isTextLike && file.size < 2 * 1024 * 1024) {
          const text = await file.text();
          createItem({
            title: file.name,
            content: text,
            mimeType: file.type,
            fileName: file.name,
            fileSize: file.size,
            folderId: targetFolderId,
          });
        } else {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.readAsDataURL(file);
          });
          createItem({
            title: file.name,
            content: '',
            mimeType: file.type,
            fileName: file.name,
            fileSize: file.size,
            dataUrl,
            folderId: targetFolderId,
          });
        }
      }

      pushToast(`Added ${list.length} ${list.length === 1 ? 'file' : 'files'}`, 'success');
    },
    [createItem, pushToast]
  );

  const importBackupJSON = useCallback(
    async (file: File) => {
      try {
        const raw = await file.text();
        const parsed = JSON.parse(raw) as WorkspaceState | { state?: WorkspaceState };
        const importedState = 'state' in parsed && parsed.state ? parsed.state : (parsed as WorkspaceState);
        if (!importedState || !Array.isArray(importedState.items)) {
          pushToast('Invalid backup JSON file', 'error');
          return;
        }
        commit(
          (prev) => {
            const { merged } = mergeWorkspaceStates(prev, importedState);
            return merged;
          },
          { immediate: true }
        );
        pushToast(`Merged & synced ${importedState.items.length} items`, 'success');
      } catch {
        pushToast('Could not read backup JSON', 'error');
      }
    },
    [commit, pushToast]
  );

  return {
    state,
    syncStatus,
    cloudInfo,
    syncNow,
    toasts,
    pushToast,
    updatePrefs,
    createItem,
    updateItem,
    toggleChecklistLine,
    duplicateItem,
    trashItems,
    restoreItems,
    permanentDeleteItems,
    emptyTrash,
    moveItemsToFolder,
    createFolder,
    renameFolder,
    moveFolder,
    updateFolderStyle,
    arrangeUnfiledIntoFolders,
    deleteFolder,
    importFiles,
    importBackupJSON,
  };
}
