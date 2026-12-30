import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BarChart3,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Cloud,
  CloudOff,
  Download,
  FileText,
  FolderPlus,
  HardDrive,
  HelpCircle,
  LayoutTemplate,
  Moon,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Share2,
  Star,
  Sun,
  Table,
  Trash2,
  Upload,
  Vault,
  X,
} from 'lucide-react';
import { sortFoldersByPriority, type SyncStatus } from '../hooks/useWorkspace';
import { FolderIcon } from './FolderIcon';
import type { ActiveNav, VaultFolder, VaultItem } from '../types/vault';
import type { CloudSyncSnapshot } from '../utils/storage';
import { formatFileSize } from '../utils/format';

interface SidebarProps {
  open: boolean;
  collapsed: boolean;
  onClose: () => void;
  syncStatus: SyncStatus;
  cloudInfo: CloudSyncSnapshot;
  onSyncNow: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  activeNav: ActiveNav;
  onSelectNav: (nav: ActiveNav) => void;
  items: VaultItem[];
  folders: VaultFolder[];
  onCreateFolder: (name: string, parentId?: string | null) => void;
  onRenameFolder: (id: string, name: string) => void;
  onMoveFolder: (folderId: string, targetParentId: string | null) => void;
  onDeleteFolder: (id: string) => void;
  onDropItemToFolder: (itemId: string, folderId: string | null) => void;
  onNewNote: () => void;
  onNewChecklist: () => void;
  onNewCsv: () => void;
  onOpenTemplates: () => void;
  onUploadFiles: (files: FileList) => void;
  onExportAllZip: () => void;
  onExportBackupJson: () => void;
  onImportBackupJson: (file: File) => void;
  onOpenSyncModal: () => void;
  onOpenHelp: () => void;
}

export function Sidebar({
  open,
  collapsed,
  onClose,
  syncStatus,
  cloudInfo,
  onSyncNow,
  theme,
  onToggleTheme,
  activeNav,
  onSelectNav,
  items,
  folders,
  onCreateFolder,
  onRenameFolder,
  onMoveFolder,
  onDeleteFolder,
  onDropItemToFolder,
  onNewNote,
  onNewChecklist,
  onNewCsv,
  onOpenTemplates,
  onUploadFiles,
  onExportAllZip,
  onExportBackupJson,
  onImportBackupJson,
  onOpenSyncModal,
  onOpenHelp,
}: SidebarProps) {
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [creatingParentId, setCreatingParentId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(new Set());
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const backupRef = useRef<HTMLDivElement | null>(null);
  const newMenuRef = useRef<HTMLDivElement | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (backupRef.current && !backupRef.current.contains(e.target as Node)) {
        setBackupOpen(false);
      }
      if (newMenuRef.current && !newMenuRef.current.contains(e.target as Node)) {
        setNewMenuOpen(false);
      }
    };
    if (backupOpen || newMenuOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [backupOpen, newMenuOpen]);

  const activeItems = items.filter((i) => !i.trashed);
  const starredCount = activeItems.filter((i) => i.starred).length;
  const pinnedCount = activeItems.filter((i) => i.pinned).length;
  const trashCount = items.filter((i) => i.trashed).length;

  const getDescendantIds = (folderId: string): Set<string> => {
    const set = new Set<string>([folderId]);
    let added = true;
    while (added) {
      added = false;
      for (const f of folders) {
        if (f.parentId && set.has(f.parentId) && !set.has(f.id)) {
          set.add(f.id);
          added = true;
        }
      }
    }
    return set;
  };

  const folderTreeCount = (folderId: string) => {
    const ids = getDescendantIds(folderId);
    return activeItems.filter((i) => i.folderId && ids.has(i.folderId)).length;
  };

  const toggleFolderExpand = (folderId: string) => {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const handleSelect = (nav: ActiveNav) => {
    onSelectNav(nav);
    onClose();
  };

  const submitNewFolder = () => {
    if (newFolderName.trim()) {
      onCreateFolder(newFolderName.trim(), creatingParentId);
      if (creatingParentId) {
        setCollapsedFolders((prev) => {
          const next = new Set(prev);
          next.delete(creatingParentId);
          return next;
        });
      }
    }
    setNewFolderName('');
    setCreatingFolder(false);
    setCreatingParentId(null);
  };

  const submitRename = (id: string) => {
    if (renameValue.trim()) {
      onRenameFolder(id, renameValue.trim());
    }
    setRenamingId(null);
  };

  const folderIdSet = new Set(folders.map((f) => f.id));
  const rootFolders = sortFoldersByPriority(
    folders.filter((f) => !f.parentId || !folderIdSet.has(f.parentId))
  );

  const renderFolderNode = (folder: VaultFolder, depth = 0): React.ReactNode => {
    const navKey: ActiveNav = `folder:${folder.id}`;
    const isActive = activeNav === navKey;
    const isDragOver = dragOverFolderId === folder.id;
    const children = sortFoldersByPriority(folders.filter((f) => f.parentId === folder.id));
    const hasChildren = children.length > 0;
    const isExpanded = !collapsedFolders.has(folder.id);
    const count = folderTreeCount(folder.id);

    return (
      <div key={folder.id}>
        <div
          draggable={renamingId !== folder.id}
          onDragStart={(e) => {
            e.dataTransfer.setData('text/omnivault-folder', folder.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          style={{ paddingLeft: `${10 + depth * 14}px` }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverFolderId(folder.id);
          }}
          onDragLeave={() => setDragOverFolderId(null)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOverFolderId(null);
            const itemId = e.dataTransfer.getData('text/omnivault-item');
            if (itemId) {
              onDropItemToFolder(itemId, folder.id);
              return;
            }
            const draggedFolderId = e.dataTransfer.getData('text/omnivault-folder');
            if (draggedFolderId && draggedFolderId !== folder.id) {
              onMoveFolder(draggedFolderId, folder.id);
            }
          }}
          className={`group nav-row flex items-center justify-between pr-2 py-1.5 ${
            isDragOver
              ? 'ring-2 ring-[var(--accent)] bg-[var(--accent-soft)]'
              : isActive
                ? 'is-active'
                : ''
          }`}
        >
          {renamingId === folder.id ? (
            <div className="flex items-center gap-1 flex-1 min-w-0">
              <input
                autoFocus
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submitRename(folder.id);
                  if (e.key === 'Escape') setRenamingId(null);
                }}
                className="field-input flex-1 min-w-0 rounded-md px-2 py-0.5 text-xs"
              />
              <button
                type="button"
                onClick={() => submitRename(folder.id)}
                className="p-1 text-emerald-500"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                {hasChildren ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFolderExpand(folder.id);
                    }}
                    className="p-0.5 text-muted hover:text-primary rounded"
                    aria-label={isExpanded ? 'Collapse folder' : 'Expand folder'}
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                ) : (
                  <span className="w-2 shrink-0" />
                )}
                <button
                  type="button"
                  onClick={() => handleSelect(navKey)}
                  title={folder.name}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left py-0.5"
                >
                  <span className="shrink-0" style={{ color: folder.color }}>
                    <FolderIcon name={folder.icon} className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">{folder.name}</span>
                </button>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <div className="hidden group-hover:flex focus-within:flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingParentId(folder.id);
                      setCreatingFolder(true);
                      setNewFolderName('');
                    }}
                    title="New subfolder"
                    className="p-1 rounded hover:bg-muted-fill text-muted hover:text-primary transition"
                  >
                    <FolderPlus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingId(folder.id);
                      setRenameValue(folder.name);
                    }}
                    title="Rename folder"
                    className="p-1 rounded hover:bg-muted-fill text-muted hover:text-primary transition"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFolder(folder.id)}
                    title="Delete folder"
                    className="p-1 rounded hover:bg-muted-fill text-muted hover:text-rose-400 transition"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                {count > 0 && (
                  <span className="text-[11.5px] text-muted tabular-nums font-medium pl-1">
                    {count}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {creatingFolder && creatingParentId === folder.id && (
          <div
            style={{ paddingLeft: `${24 + depth * 14}px` }}
            className="flex items-center gap-1.5 pr-1.5 my-1"
          >
            <input
              autoFocus
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitNewFolder();
                if (e.key === 'Escape') {
                  setCreatingFolder(false);
                  setCreatingParentId(null);
                  setNewFolderName('');
                }
              }}
              placeholder="Subfolder name…"
              className="field-input flex-1 min-w-0 rounded-lg px-2 py-1 text-xs"
            />
            <button
              type="button"
              onClick={submitNewFolder}
              className="btn-primary p-1 rounded-lg"
              title="Create subfolder"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {hasChildren && isExpanded && (
          <div className="space-y-0.5">
            {children.map((child) => renderFolderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const primaryNav: Array<{
    id: ActiveNav;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'all',
      label: 'My Drive',
      icon: <HardDrive className="w-4 h-4 shrink-0 text-indigo-400" />,
      count: activeItems.length || undefined,
    },
    {
      id: 'recent',
      label: 'Recent',
      icon: <Clock className="w-4 h-4 shrink-0 text-sky-400" />,
    },
    {
      id: 'pinned',
      label: 'Pinned',
      icon: <Pin className="w-4 h-4 shrink-0 text-amber-400" />,
      count: pinnedCount || undefined,
    },
    {
      id: 'starred',
      label: 'Starred',
      icon: <Star className="w-4 h-4 shrink-0 text-yellow-400" />,
      count: starredCount || undefined,
    },
    {
      id: 'insights',
      label: 'Insights',
      icon: <BarChart3 className="w-4 h-4 shrink-0 text-cyan-400" />,
    },
    {
      id: 'trash',
      label: 'Trash',
      icon: <Trash2 className="w-4 h-4 shrink-0 text-rose-400" />,
      count: trashCount || undefined,
    },
  ];

  const syncDotClass =
    syncStatus === 'saving'
      ? 'bg-amber-400 animate-sync-pulse'
      : syncStatus === 'loading'
        ? 'bg-blue-400 animate-sync-pulse'
        : syncStatus === 'error'
          ? 'bg-rose-500'
          : syncStatus === 'offline'
            ? 'bg-slate-400'
            : 'bg-emerald-500';

  const syncLabel =
    syncStatus === 'saving'
      ? 'Saving to Cloudflare…'
      : syncStatus === 'loading'
        ? 'Syncing Cloudflare…'
        : syncStatus === 'error'
          ? 'Cloud sync failed'
          : syncStatus === 'offline'
            ? 'Offline (local saved)'
            : 'Cloudflare synced';

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[260px] max-w-[85vw] bg-sidebar border-r border-subtle flex flex-col shrink-0 transition-transform duration-200 ease-out ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:hidden' : ''}`}
      >
        {/* Brand Header */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-subtle shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('all')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <span className="w-8 h-8 rounded-lg btn-primary flex items-center justify-center shrink-0 shadow-sm">
              <Vault className="w-4 h-4" />
            </span>
            <div className="leading-none min-w-0">
              <div className="text-[14.5px] font-semibold tracking-tight text-primary truncate">
                OmniVault Drive
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-muted">
                <span className={`w-1.5 h-1.5 rounded-full ${syncDotClass}`} />
                <span className="truncate">{syncLabel}</span>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="lg:hidden btn-ghost p-1.5 rounded-lg"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Google Drive "+ New" Button */}
        <div className="px-3 pt-3.5 pb-1 relative" ref={newMenuRef}>
          <button
            type="button"
            onClick={() => setNewMenuOpen((v) => !v)}
            className="w-full btn-primary py-2.5 px-4 rounded-xl text-[13.5px] font-semibold flex items-center justify-center gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>New</span>
          </button>

          {newMenuOpen && (
            <div className="absolute left-3 right-3 mt-1.5 rounded-xl bg-elevated border border-default shadow-popover p-1.5 z-50 animate-scale-in">
              <button
                type="button"
                onClick={() => {
                  setCreatingParentId(null);
                  setCreatingFolder(true);
                  setNewMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <FolderPlus className="w-4 h-4 text-indigo-400" />
                <span>New Folder</span>
              </button>
              <div className="my-1 border-t border-subtle" />
              <button
                type="button"
                onClick={() => {
                  onNewNote();
                  setNewMenuOpen(false);
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <FileText className="w-4 h-4 text-emerald-400" />
                <span>New Prompt / Note</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNewChecklist();
                  setNewMenuOpen(false);
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <CheckSquare className="w-4 h-4 text-amber-400" />
                <span>Checklist</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNewCsv();
                  setNewMenuOpen(false);
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <Table className="w-4 h-4 text-cyan-400" />
                <span>Spreadsheet (CSV)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenTemplates();
                  setNewMenuOpen(false);
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <LayoutTemplate className="w-4 h-4 text-violet-400" />
                <span>From Template…</span>
              </button>
              <div className="my-1 border-t border-subtle" />
              <button
                type="button"
                onClick={() => {
                  uploadRef.current?.click();
                  setNewMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <Upload className="w-4 h-4 text-pink-400" />
                <span>Upload Files…</span>
              </button>
            </div>
          )}

          <input
            ref={uploadRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                onUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </div>

        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          {/* Drive Navigation */}
          <div>
            <nav className="space-y-0.5">
              {primaryNav.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => handleSelect(entry.id)}
                  onDragOver={
                    entry.id === 'all'
                      ? (e) => {
                          e.preventDefault();
                          setDragOverFolderId('__root__');
                        }
                      : undefined
                  }
                  onDragLeave={entry.id === 'all' ? () => setDragOverFolderId(null) : undefined}
                  onDrop={
                    entry.id === 'all'
                      ? (e) => {
                          e.preventDefault();
                          setDragOverFolderId(null);
                          const itemId = e.dataTransfer.getData('text/omnivault-item');
                          if (itemId) onDropItemToFolder(itemId, null);
                          const draggedFolderId = e.dataTransfer.getData('text/omnivault-folder');
                          if (draggedFolderId) onMoveFolder(draggedFolderId, null);
                        }
                      : undefined
                  }
                  className={`nav-row w-full flex items-center justify-between px-2.5 py-2 ${
                    entry.id === 'all' && dragOverFolderId === '__root__'
                      ? 'ring-2 ring-[var(--accent)] bg-[var(--accent-soft)]'
                      : activeNav === entry.id
                        ? 'is-active'
                        : ''
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {entry.icon}
                    <span className="truncate">{entry.label}</span>
                  </span>
                  {entry.count !== undefined && (
                    <span className="text-[11.5px] text-muted tabular-nums font-medium">
                      {entry.count}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          {/* Nested Folders Tree */}
          <div>
            <div className="px-2.5 mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                My Drive Folders
              </span>
              <button
                type="button"
                onClick={() => {
                  setCreatingParentId(null);
                  setCreatingFolder((v) => !v);
                }}
                title="New root folder"
                className="btn-ghost p-1 rounded-md text-muted hover:text-primary"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {creatingFolder && creatingParentId === null && (
              <div className="flex items-center gap-1.5 px-1.5 mb-2">
                <input
                  autoFocus
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitNewFolder();
                    if (e.key === 'Escape') {
                      setCreatingFolder(false);
                      setNewFolderName('');
                    }
                  }}
                  placeholder="Folder name…"
                  className="field-input flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={submitNewFolder}
                  className="btn-primary p-1.5 rounded-lg"
                  title="Create folder"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {folders.length === 0 && !creatingFolder ? (
              <button
                type="button"
                onClick={() => {
                  setCreatingParentId(null);
                  setCreatingFolder(true);
                }}
                className="w-full text-left px-2.5 py-2 text-xs text-muted hover:text-primary rounded-lg border border-dashed border-subtle transition"
              >
                + Create your first folder
              </button>
            ) : (
              <div className="space-y-0.5">
                {rootFolders.map((folder) => renderFolderNode(folder, 0))}
              </div>
            )}
          </div>
        </div>

        {/* Live Cloudflare Cloud Storage Card */}
        <div className="px-3 py-2.5 border-t border-subtle bg-surface/40">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {syncStatus === 'offline' || syncStatus === 'error' ? (
                <CloudOff className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <div className="min-w-0 leading-tight">
                <div className="text-[11.5px] font-semibold text-primary truncate">
                  {syncLabel}
                </div>
                <div className="text-[10.5px] text-muted truncate tabular-nums">
                  {activeItems.length} files
                  {cloudInfo.payloadBytes > 0 ? ` · ${formatFileSize(cloudInfo.payloadBytes)}` : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSyncNow}
              disabled={syncStatus === 'saving' || syncStatus === 'loading'}
              title="Force sync with Cloudflare KV now"
              className="btn-ghost p-1.5 rounded-lg text-muted hover:text-primary disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  syncStatus === 'saving' || syncStatus === 'loading' ? 'animate-spin' : ''
                }`}
              />
            </button>
          </div>
          {cloudInfo.lastError && (
            <div className="mt-1.5 text-[10.5px] text-rose-400 leading-snug break-words">
              {cloudInfo.lastError}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="p-2.5 border-t border-subtle flex items-center justify-between gap-1 shrink-0 relative">
          <div className="flex items-center gap-0.5" ref={backupRef}>
            <button
              type="button"
              onClick={onOpenSyncModal}
              title="Cross-device sync link"
              className="btn-ghost px-2 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={() => setBackupOpen((v) => !v)}
              title="Backup & Export"
              className="btn-ghost px-2 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
              <span>Backup</span>
            </button>

            {backupOpen && (
              <div className="absolute bottom-12 left-2.5 w-52 rounded-xl bg-elevated border border-default shadow-popover p-1.5 z-50 animate-scale-in">
                <button
                  type="button"
                  onClick={() => {
                    onExportAllZip();
                    setBackupOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
                >
                  <Archive className="w-4 h-4 text-muted" />
                  Export all as ZIP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportBackupJson();
                    setBackupOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
                >
                  <Download className="w-4 h-4 text-muted" />
                  Download JSON backup
                </button>
                <label className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition cursor-pointer">
                  <Upload className="w-4 h-4 text-muted" />
                  Restore / Merge JSON
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        onImportBackupJson(file);
                        e.target.value = '';
                      }
                      setBackupOpen(false);
                    }}
                  />
                </label>
              </div>
            )}
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onOpenHelp}
              title="Shortcuts & guide"
              className="btn-ghost p-1.5 rounded-lg"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="btn-ghost p-1.5 rounded-lg"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
