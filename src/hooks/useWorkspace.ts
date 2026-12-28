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
  generateId,
  loadWorkspaceState,
  saveWorkspaceState,
} from '../utils/storage';

export type SyncStatus = 'loading' | 'saving' | 'synced';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'info' | 'success' | 'warning' | 'error';
}

function inferFolderIcon(name: string): string {
  const n = name.toLowerCase();
  if (/prompt|ai|gpt|gemini|claude|idea/.test(n)) return 'lightbulb';
  if (/project|launch|app|build/.test(n)) return 'rocket';
  if (/finance|budget|money|expense|sheet|data/.test(n)) return 'wallet';
  if (/task|todo|check|plan|sprint/.test(n)) return 'check';
  if (/code|script|dev|api|tech/.test(n)) return 'code';
  if (/link|web|bookmark|url/.test(n)) return 'globe';
  if (/media|image|photo|video|design|file/.test(n)) return 'image';
  if (/study|learn|book|course|research/.test(n)) return 'book';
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
    item.type === 'note' &&
    /\b(prompt|prompts|act as|system prompt|chatgpt|gpt|gemini|claude|midjourney|dall-e|persona|roleplay|generate a|write a prompt|ai assistant)\b/.test(
      hay
    )
  ) {
    return { name: 'AI Prompts', color: '#8b5cf6', icon: 'lightbulb' };
  }
  if (item.type === 'csv') {
    return { name: 'Spreadsheets', color: '#f59e0b', icon: 'wallet' };
  }
  if (item.type === 'code') {
    return { name: 'Code & Scripts', color: '#6366f1', icon: 'code' };
  }
  if (item.type === 'link') {
    return { name: 'Links & Bookmarks', color: '#06b6d4', icon: 'globe' };
  }
  if (item.type === 'image' || item.type === 'pdf' || item.type === 'file') {
    return { name: 'Media & Files', color: '#ec4899', icon: 'image' };
  }
  if (/^\s*-\s*\[[ xX]\]/m.test(item.content || '')) {
    return { name: 'Tasks & Checklists', color: '#10b981', icon: 'check' };
  }
  return { name: 'Notes & Prompts', color: '#3b82f6', icon: 'file' };
}

function autoArrangeWorkspaceState(state: WorkspaceState): {
  next: WorkspaceState;
  changed: boolean;
  movedCount: number;
} {
  let changed = false;
  let movedCount = 0;

  const nextFolders: VaultFolder[] = state.folders.map((f) => {
    if (!f.icon) {
      changed = true;
      return { ...f, icon: inferFolderIcon(f.name) };
    }
    return f;
  });

  const folderIds = new Set(nextFolders.map((f) => f.id));

  const ensureFolder = (name: string, color: string, icon: string): string => {
    const existing = nextFolders.find(
      (f) => !f.parentId && f.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) return existing.id;
    const created: VaultFolder = {
      id: generateId('fld'),
      name,
      color,
      icon,
      parentId: null,
      createdAt: Date.now(),
    };
    nextFolders.push(created);
    folderIds.add(created.id);
    changed = true;
    return created.id;
  };

  const nextItems = state.items.map((item) => {
    if (item.trashed) return item;
    if (item.folderId && folderIds.has(item.folderId)) return item;
    const target = classifyItemFolder(item);
    const targetId = ensureFolder(target.name, target.color, target.icon);
    changed = true;
    movedCount++;
    return { ...item, folderId: targetId };
  });

  if (!changed) {
    return { next: state, changed: false, movedCount: 0 };
  }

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
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const tabIdRef = useRef(generateId('tab'));
  const channelRef = useRef<BroadcastChannel | null>(null);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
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
      meta.setAttribute('content', theme === 'light' ? '#f5f6f8' : '#101114');
    }
  }, [state?.prefs.theme]);

  // Initial load + #share= import + BroadcastChannel listener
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
          saveWorkspaceState(loaded);
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
          pushToast(`Imported "${imported.title}"`, 'success');
        }
      }

      const arranged = autoArrangeWorkspaceState(loaded);
      if (arranged.changed) {
        loaded = arranged.next;
        saveWorkspaceState(loaded);
        if (arranged.movedCount > 0) {
          pushToast(
            `Organized ${arranged.movedCount} ${arranged.movedCount === 1 ? 'item' : 'items'} into folders`,
            'success'
          );
        }
      }

      setState(loaded);
      setSyncStatus('synced');
    });

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (ev) => {
        if (ev.data?.sender !== tabIdRef.current && ev.data?.state) {
          setState(ev.data.state as WorkspaceState);
          setSyncStatus('synced');
        }
      };
    }

    return () => {
      active = false;
      channelRef.current?.close();
    };
  }, [pushToast]);

  const commit = useCallback((updater: (prev: WorkspaceState) => WorkspaceState) => {
    setSyncStatus('saving');
    setState((prev) => {
      const base = prev || createStarterState();
      const next: WorkspaceState = {
        ...updater(base),
        lastSyncedAt: Date.now(),
      };
      saveWorkspaceState(next).then(() => {
        setSyncStatus('synced');
      });
      try {
        channelRef.current?.postMessage({ sender: tabIdRef.current, state: next });
      } catch {
        // ignore clone errors
      }
      return next;
    });
  }, []);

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

      commit((prev) => {
        const draftState: WorkspaceState = {
          ...prev,
          items: [newItem, ...prev.items],
        };
        if (!newItem.folderId) {
          return autoArrangeWorkspaceState(draftState).next;
        }
        return draftState;
      });
      return newItem;
    },
    [commit]
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<VaultItem>, snapshotLabel?: string) => {
      commit((prev) => ({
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
                ].slice(0, 20)
              : item.versions;

          return {
            ...item,
            ...patch,
            versions: nextVersions,
            updatedAt: Date.now(),
          };
        }),
      }));
    },
    [commit]
  );

  const toggleChecklistLine = useCallback(
    (itemId: string, lineIndex: number) => {
      commit((prev) => ({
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
      }));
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
      commit((prev) => ({
        ...prev,
        items: [copy, ...prev.items],
      }));
      pushToast(`Duplicated "${target.title}"`, 'success');
    },
    [commit, pushToast, state?.items]
  );

  const trashItems = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      const now = Date.now();
      commit((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          idSet.has(item.id) ? { ...item, trashed: true, trashedAt: now, pinned: false } : item
        ),
      }));
      pushToast(`Moved ${ids.length} ${ids.length === 1 ? 'item' : 'items'} to Trash`, 'info');
    },
    [commit, pushToast]
  );

  const restoreItems = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      commit((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          idSet.has(item.id) ? { ...item, trashed: false, trashedAt: undefined } : item
        ),
      }));
      pushToast(`Restored ${ids.length} ${ids.length === 1 ? 'item' : 'items'}`, 'success');
    },
    [commit, pushToast]
  );

  const permanentDeleteItems = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      commit((prev) => ({
        ...prev,
        items: prev.items.filter((item) => !idSet.has(item.id)),
      }));
      pushToast(`Deleted ${ids.length} ${ids.length === 1 ? 'item' : 'items'} permanently`, 'warning');
    },
    [commit, pushToast]
  );

  const emptyTrash = useCallback(() => {
    commit((prev) => ({
      ...prev,
      items: prev.items.filter((item) => !item.trashed),
    }));
    pushToast('Trash emptied', 'info');
  }, [commit, pushToast]);

  const moveItemsToFolder = useCallback(
    (ids: string[], folderId: string | null) => {
      const idSet = new Set(ids);
      commit((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          idSet.has(item.id) ? { ...item, folderId, updatedAt: Date.now() } : item
        ),
      }));
      const folderName = folderId
        ? state?.folders.find((f) => f.id === folderId)?.name || 'Folder'
        : 'Unfiled';
      pushToast(`Moved to ${folderName}`, 'success');
    },
    [commit, pushToast, state?.folders]
  );

  const autoArrangeAll = useCallback(() => {
    let changed = 0;
    commit((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.trashed) return item;
        const nextCat = autoCategorize(item.title, item.content, item.mimeType, item.fileName);
        if (nextCat !== item.category) {
          changed++;
          return { ...item, category: nextCat, updatedAt: Date.now() };
        }
        return item;
      }),
    }));
    pushToast(
      changed > 0
        ? `Organized ${changed} ${changed === 1 ? 'item' : 'items'}`
        : 'Everything is already neatly sorted',
      'success'
    );
  }, [commit, pushToast]);

  const createFolder = useCallback(
    (name: string, color?: string, parentId?: string | null, icon?: string): VaultFolder => {
      const trimmed = name.trim() || 'New Folder';
      const folder: VaultFolder = {
        id: generateId('fld'),
        name: trimmed,
        color: color || FOLDER_COLORS[(state?.folders.length || 0) % FOLDER_COLORS.length],
        icon: icon || 'folder',
        parentId: parentId ?? null,
        createdAt: Date.now(),
      };
      commit((prev) => ({
        ...prev,
        folders: [...prev.folders, folder],
      }));
      pushToast(`Created folder "${trimmed}"`, 'success');
      return folder;
    },
    [commit, pushToast, state?.folders.length]
  );

  const renameFolder = useCallback(
    (folderId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      commit((prev) => ({
        ...prev,
        folders: prev.folders.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f)),
      }));
      pushToast(`Renamed to "${trimmed}"`, 'info');
    },
    [commit, pushToast]
  );

  const updateFolderStyle = useCallback(
    (folderId: string, patch: { color?: string; icon?: string }) => {
      commit((prev) => ({
        ...prev,
        folders: prev.folders.map((f) => (f.id === folderId ? { ...f, ...patch } : f)),
      }));
    },
    [commit]
  );

  const arrangeUnfiledIntoFolders = useCallback(() => {
    let movedCount = 0;
    commit((prev) => {
      const res = autoArrangeWorkspaceState(prev);
      movedCount = res.movedCount;
      return res.next;
    });
    pushToast(
      movedCount > 0
        ? `Arranged ${movedCount} ${movedCount === 1 ? 'item' : 'items'} into folders`
        : 'All prompts & files are neatly in folders',
      'success'
    );
  }, [commit, pushToast]);

  const deleteFolder = useCallback(
    (folderId: string) => {
      commit((prev) => {
        const target = prev.folders.find((f) => f.id === folderId);
        const fallbackParent = target?.parentId ?? null;
        const nextNav: ActiveNav =
          prev.prefs.activeNav === `folder:${folderId}`
            ? (fallbackParent ? `folder:${fallbackParent}` : 'all')
            : prev.prefs.activeNav;
        return {
          ...prev,
          folders: prev.folders
            .filter((f) => f.id !== folderId)
            .map((f) => (f.parentId === folderId ? { ...f, parentId: fallbackParent } : f)),
          items: prev.items.map((item) =>
            item.folderId === folderId ? { ...item, folderId: fallbackParent } : item
          ),
          prefs: { ...prev.prefs, activeNav: nextNav },
        };
      });
      pushToast('Folder removed (items kept)', 'info');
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

      pushToast(
        `Added ${list.length} ${list.length === 1 ? 'file' : 'files'}`,
        'success'
      );
    },
    [createItem, pushToast]
  );

  const importBackupJSON = useCallback(
    async (file: File) => {
      try {
        const raw = await file.text();
        const parsed = JSON.parse(raw) as WorkspaceState;
        if (!parsed || !Array.isArray(parsed.items)) {
          pushToast('Invalid backup JSON file', 'error');
          return;
        }
        commit(() => ({
          version: 4,
          items: parsed.items,
          folders: Array.isArray(parsed.folders) ? parsed.folders : [],
          prefs: parsed.prefs || {
            theme: 'dark',
            viewMode: 'grid',
            sortBy: 'updated',
            activeNav: 'all',
          },
          lastSyncedAt: Date.now(),
        }));
        pushToast(`Restored ${parsed.items.length} items`, 'success');
      } catch {
        pushToast('Could not read backup JSON', 'error');
      }
    },
    [commit, pushToast]
  );

  return {
    state,
    syncStatus,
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
    autoArrangeAll,
    createFolder,
    renameFolder,
    updateFolderStyle,
    arrangeUnfiledIntoFolders,
    deleteFolder,
    importFiles,
    importBackupJSON,
  };
}
