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

const GENERIC_AUTO_FOLDER_NAMES = new Set([
  'ai prompts',
  'notes & prompts',
  'notes & other',
]);

export function getFolderSortRank(name: string): number {
  const n = name.trim().toLowerCase();
  if (/video|reel|short|youtube|sora|veo|runway|kling|cinema|film|clip|animation/.test(n)) return 0;
  if (/learn|study|course|tutor|education|exam|book|research|teach/.test(n)) return 1;
  if (/prompt|ai\b|gpt|gemini|claude/.test(n)) return 2;
  if (/code|script|dev|api|tech/.test(n)) return 3;
  if (/link|bookmark|web|url/.test(n)) return 4;
  if (/sheet|finance|budget|money|csv|data/.test(n)) return 5;
  if (/task|todo|check|plan|sprint/.test(n)) return 6;
  if (/media|image|photo|design|file/.test(n)) return 7;
  if (/note|doc|write|text|general|other/.test(n)) return 8;
  return 50;
}

export function sortFoldersByPriority(folders: VaultFolder[]): VaultFolder[] {
  return [...folders].sort((a, b) => {
    const ra = getFolderSortRank(a.name);
    const rb = getFolderSortRank(b.name);
    if (ra !== rb) return ra - rb;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });
}

function inferFolderIcon(name: string): string {
  const n = name.toLowerCase();
  if (/video|reel|short|youtube|sora|veo|runway|kling|cinema|film|clip|animation/.test(n)) return 'video';
  if (/learn|study|book|course|research|tutor|teach|exam/.test(n)) return 'book';
  if (/prompt|ai|gpt|gemini|claude|idea/.test(n)) return 'lightbulb';
  if (/project|launch|app|build/.test(n)) return 'rocket';
  if (/finance|budget|money|expense|sheet|data/.test(n)) return 'wallet';
  if (/task|todo|check|plan|sprint/.test(n)) return 'check';
  if (/code|script|dev|api|tech/.test(n)) return 'code';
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

  // 1st Priority: Video Prompts
  if (
    /\b(video|videos|veo|veo3|sora|runway|kling|pika|luma|cinematic|camera angle|camera movement|drone shot|b-roll|storyboard|reel|reels|youtube|shorts|filmmaking|scene description|motion prompt|text to video|text-to-video|image to video|image-to-video|voiceover|footage|timelapse|tracking shot|slow motion|lighting setup|3d animation|video prompt|video script)\b/.test(
      hay
    )
  ) {
    return { name: 'Video Prompts', color: '#ec4899', icon: 'video' };
  }

  // 2nd Priority: Learning Prompts
  if (
    /\b(learn|learning|study|studying|explain|teach|tutor|mentor|course|lesson|curriculum|roadmap|syllabus|feynman|eli5|concept|understand|quiz|flashcard|exam|revision|deep dive|breakdown|step by step|step-by-step|summarize|book summary|research prompt|learning prompt|study guide|homework|notes summary)\b/.test(
      hay
    )
  ) {
    return { name: 'Learning Prompts', color: '#10b981', icon: 'book' };
  }

  // 3rd Priority: General AI Prompts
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
    return { name: 'Media & Files', color: '#f43f5e', icon: 'image' };
  }
  if (/^\s*-\s*\[[ xX]\]/m.test(item.content || '')) {
    return { name: 'Tasks & Checklists', color: '#14b8a6', icon: 'check' };
  }
  return { name: 'Notes & Other', color: '#3b82f6', icon: 'file' };
}

function autoArrangeWorkspaceState(
  state: WorkspaceState,
  options?: { reclassifyGeneric?: boolean }
): {
  next: WorkspaceState;
  changed: boolean;
  movedCount: number;
} {
  let changed = false;
  let movedCount = 0;

  let nextFolders: VaultFolder[] = state.folders.map((f) => {
    const inferred = inferFolderIcon(f.name);
    if (!f.icon || (f.icon === 'folder' && inferred !== 'folder')) {
      changed = true;
      return { ...f, icon: inferred };
    }
    return f;
  });

  const folderById = new Map(nextFolders.map((f) => [f.id, f]));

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
    folderById.set(created.id, created);
    changed = true;
    return created.id;
  };

  const nextItems = state.items.map((item) => {
    if (item.trashed) return item;
    const currentFolder = item.folderId ? folderById.get(item.folderId) : undefined;
    const isUnfiled = !currentFolder;
    const isInGenericAutoFolder =
      Boolean(options?.reclassifyGeneric) &&
      Boolean(currentFolder) &&
      !currentFolder?.parentId &&
      GENERIC_AUTO_FOLDER_NAMES.has(currentFolder!.name.trim().toLowerCase());

    if (!isUnfiled && !isInGenericAutoFolder) {
      return item;
    }

    const target = classifyItemFolder(item);

    // When reclassifying from a generic auto-folder, only move if it matches
    // Video Prompts or Learning Prompts (or if it was unfiled).
    if (
      isInGenericAutoFolder &&
      target.name !== 'Video Prompts' &&
      target.name !== 'Learning Prompts'
    ) {
      return item;
    }

    const targetId = ensureFolder(target.name, target.color, target.icon);
    if (item.folderId === targetId) return item;
    changed = true;
    movedCount++;
    return { ...item, folderId: targetId };
  });

  // Sort root folders cleanly: Video Prompts -> Learning Prompts -> AI Prompts -> etc.
  const sortedFolders = sortFoldersByPriority(nextFolders);
  const orderChanged = sortedFolders.some((f, idx) => nextFolders[idx]?.id !== f.id);
  if (orderChanged) {
    nextFolders = sortedFolders;
    changed = true;
  }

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

      const arranged = autoArrangeWorkspaceState(loaded, { reclassifyGeneric: true });
      if (arranged.changed) {
        loaded = arranged.next;
        saveWorkspaceState(loaded);
        if (arranged.movedCount > 0) {
          pushToast(
            `Organized ${arranged.movedCount} ${arranged.movedCount === 1 ? 'prompt' : 'prompts'} (Video → Learning → Etc.)`,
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
        icon: icon || inferFolderIcon(trimmed),
        parentId: parentId ?? null,
        createdAt: Date.now(),
      };
      commit((prev) => ({
        ...prev,
        folders: sortFoldersByPriority([...prev.folders, folder]),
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
        folders: sortFoldersByPriority(
          prev.folders.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f))
        ),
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
      const res = autoArrangeWorkspaceState(prev, { reclassifyGeneric: true });
      movedCount = res.movedCount;
      return res.next;
    });
    pushToast(
      movedCount > 0
        ? `Arranged ${movedCount} ${movedCount === 1 ? 'item' : 'items'} (Video → Learning → Etc.)`
        : 'Folders sorted: Video Prompts → Learning Prompts → Etc.',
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
