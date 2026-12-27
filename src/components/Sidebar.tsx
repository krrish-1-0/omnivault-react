import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  Columns3,
  Download,
  FolderPlus,
  HelpCircle,
  LayoutGrid,
  Moon,
  MoreHorizontal,
  Pencil,
  Pin,
  Share2,
  Star,
  Sun,
  Trash2,
  Upload,
  Vault,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../constants/categories';
import type { SyncStatus } from '../hooks/useWorkspace';
import type { ActiveNav, CategoryId, VaultFolder, VaultItem } from '../types/vault';

interface SidebarProps {
  open: boolean;
  collapsed: boolean;
  onClose: () => void;
  syncStatus: SyncStatus;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  activeNav: ActiveNav;
  onSelectNav: (nav: ActiveNav) => void;
  items: VaultItem[];
  folders: VaultFolder[];
  onCreateFolder: (name: string, parentId?: string | null) => void;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onDropItemToFolder: (itemId: string, folderId: string) => void;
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
  theme,
  onToggleTheme,
  activeNav,
  onSelectNav,
  items,
  folders,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onDropItemToFolder,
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
  const [categoriesOpen, setCategoriesOpen] = useState(true);
  const [backupOpen, setBackupOpen] = useState(false);
  const backupRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (backupRef.current && !backupRef.current.contains(e.target as Node)) {
        setBackupOpen(false);
      }
    };
    if (backupOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [backupOpen]);

  const activeItems = items.filter((i) => !i.trashed);
  const starredCount = activeItems.filter((i) => i.starred).length;
  const pinnedCount = activeItems.filter((i) => i.pinned).length;
  const trashCount = items.filter((i) => i.trashed).length;

  const categoryCount = (catId: CategoryId) =>
    activeItems.filter((i) => i.category === catId).length;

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
  const rootFolders = folders.filter((f) => !f.parentId || !folderIdSet.has(f.parentId));

  const renderFolderNode = (folder: VaultFolder, depth = 0): React.ReactNode => {
    const navKey: ActiveNav = `folder:${folder.id}`;
    const isActive = activeNav === navKey;
    const isDragOver = dragOverFolderId === folder.id;
    const children = folders.filter((f) => f.parentId === folder.id);
    const hasChildren = children.length > 0;
    const isExpanded = !collapsedFolders.has(folder.id);
    const count = folderTreeCount(folder.id);

    return (
      <div key={folder.id}>
        <div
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
            if (itemId) onDropItemToFolder(itemId, folder.id);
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
                  <span className="w-4 shrink-0" />
                )}
                <button
                  type="button"
                  onClick={() => handleSelect(navKey)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left py-0.5"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: folder.color }}
                  />
                  <span className="truncate">{folder.name}</span>
                </button>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCreatingParentId(folder.id);
                    setCreatingFolder(true);
                    setNewFolderName('');
                  }}
                  title="New subfolder"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-muted-fill text-muted hover:text-primary transition"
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
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-muted-fill text-muted hover:text-primary transition"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFolder(folder.id)}
                  title="Delete folder"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-muted-fill text-muted hover:text-rose-400 transition"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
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

  const primaryNav: { id: ActiveNav; label: string; icon: React.ReactNode; count?: number }[] = [
    {
      id: 'all',
      label: 'All Items',
      icon: <LayoutGrid className="w-4 h-4 nav-icon shrink-0" />,
      count: activeItems.length,
    },
    {
      id: 'pinned',
      label: 'Pinned',
      icon: <Pin className="w-4 h-4 nav-icon shrink-0" />,
      count: pinnedCount || undefined,
    },
    {
      id: 'starred',
      label: 'Starred',
      icon: <Star className="w-4 h-4 nav-icon shrink-0" />,
      count: starredCount || undefined,
    },
    {
      id: 'board',
      label: 'Board',
      icon: <Columns3 className="w-4 h-4 nav-icon shrink-0" />,
    },
    {
      id: 'insights',
      label: 'Insights',
      icon: <BarChart3 className="w-4 h-4 nav-icon shrink-0" />,
    },
    {
      id: 'trash',
      label: 'Trash',
      icon: <Trash2 className="w-4 h-4 nav-icon shrink-0" />,
      count: trashCount || undefined,
    },
  ];

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/50 backdrop-blur-[2px] z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[248px] max-w-[84vw] bg-sidebar border-r border-subtle flex flex-col shrink-0 transition-transform duration-200 ease-out ${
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
                OmniVault
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-muted">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    syncStatus === 'saving'
                      ? 'bg-amber-400 animate-sync-pulse'
                      : syncStatus === 'loading'
                        ? 'bg-blue-400 animate-sync-pulse'
                        : 'bg-emerald-500'
                  }`}
                />
                <span>
                  {syncStatus === 'saving'
                    ? 'Saving…'
                    : syncStatus === 'loading'
                      ? 'Syncing…'
                      : 'All saved'}
                </span>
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

        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {/* Library */}
          <div>
            <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              Library
            </div>
            <nav className="space-y-0.5">
              {primaryNav.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => handleSelect(entry.id)}
                  className={`nav-row w-full flex items-center justify-between px-2.5 py-2 ${
                    activeNav === entry.id ? 'is-active' : ''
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
                Folders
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

          {/* Categories (collapsible) */}
          <div>
            <button
              type="button"
              onClick={() => setCategoriesOpen((v) => !v)}
              className="w-full px-2.5 mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted hover:text-primary transition"
            >
              <span>Categories</span>
              {categoriesOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>

            {categoriesOpen && (
              <div className="space-y-0.5">
                {CATEGORIES.map((cat) => {
                  const navKey: ActiveNav = `category:${cat.id}`;
                  const count = categoryCount(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelect(navKey)}
                      className={`nav-row w-full flex items-center justify-between px-2.5 py-1.5 ${
                        activeNav === navKey ? 'is-active' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: cat.dot }}
                        />
                        <span className="truncate">{cat.short}</span>
                      </span>
                      {count > 0 && (
                        <span className="text-[11.5px] text-muted tabular-nums font-medium">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="p-2.5 border-t border-subtle flex items-center justify-between gap-1 shrink-0 relative">
          <div className="flex items-center gap-0.5" ref={backupRef}>
            <button
              type="button"
              onClick={onOpenSyncModal}
              title="Cross-device sync & share"
              className="btn-ghost px-2 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Sync</span>
            </button>

            <button
              type="button"
              onClick={() => setBackupOpen((v) => !v)}
              title="Backup & Export"
              className="btn-ghost px-2 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
              <span>Data</span>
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
                  Restore from JSON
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
