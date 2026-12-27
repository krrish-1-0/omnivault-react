import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { ActiveNav, VaultFolder, VaultItem } from '../types/vault';

interface DriveFolderViewProps {
  activeNav: ActiveNav;
  activeFolderId: string | null;
  folders: VaultFolder[];
  items: VaultItem[];
  homeFoldersOnly: boolean;
  onToggleHomeFoldersOnly: (val: boolean) => void;
  onSelectNav: (nav: ActiveNav) => void;
  onCreateFolder: (name: string, parentId?: string | null) => void;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onDropItemToFolder: (itemId: string, folderId: string) => void;
}

export function DriveFolderView({
  activeNav,
  activeFolderId,
  folders,
  items,
  homeFoldersOnly,
  onToggleHomeFoldersOnly,
  onSelectNav,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onDropItemToFolder,
}: DriveFolderViewProps) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const isHome = activeNav === 'all';
  const isFolderView = activeNav.startsWith('folder:');
  if (!isHome && !isFolderView) return null;

  const activeItems = items.filter((i) => !i.trashed);
  const folderIdSet = new Set(folders.map((f) => f.id));

  // Folders to display at the current directory level
  const currentFolders = activeFolderId
    ? folders.filter((f) => f.parentId === activeFolderId)
    : folders.filter((f) => !f.parentId || !folderIdSet.has(f.parentId));

  // Build Google Drive breadcrumb chain
  const breadcrumbs: VaultFolder[] = [];
  if (activeFolderId) {
    let cur = folders.find((f) => f.id === activeFolderId);
    let guard = 0;
    while (cur && guard < 12) {
      breadcrumbs.unshift(cur);
      cur = cur.parentId ? folders.find((f) => f.id === cur?.parentId) : undefined;
      guard++;
    }
  }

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

  const countItemsInFolder = (folderId: string) => {
    const ids = getDescendantIds(folderId);
    return activeItems.filter((i) => i.folderId && ids.has(i.folderId)).length;
  };

  const countSubfolders = (folderId: string) =>
    folders.filter((f) => f.parentId === folderId).length;

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (trimmed) {
      onCreateFolder(trimmed, activeFolderId);
    }
    setNewName('');
    setCreating(false);
  };

  const handleRename = (id: string) => {
    const trimmed = renameVal.trim();
    if (trimmed) {
      onRenameFolder(id, trimmed);
    }
    setRenamingId(null);
  };

  return (
    <section className="space-y-3" aria-label="Drive Folders">
      {/* Google Drive Breadcrumb & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-1 border-b border-subtle">
        <nav className="flex items-center flex-wrap gap-1 text-[13.5px]" aria-label="Folder path">
          <button
            type="button"
            onClick={() => onSelectNav('all')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-medium transition ${
              isHome
                ? 'bg-surface text-primary border border-subtle'
                : 'text-secondary hover:text-primary hover:bg-muted-fill'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>My Drive</span>
          </button>

          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <div key={crumb.id} className="inline-flex items-center gap-1">
                <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
                <button
                  type="button"
                  onClick={() => onSelectNav(`folder:${crumb.id}`)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-medium transition max-w-[180px] ${
                    isLast
                      ? 'bg-surface text-primary border border-subtle'
                      : 'text-secondary hover:text-primary hover:bg-muted-fill'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: crumb.color }}
                  />
                  <span className="truncate">{crumb.name}</span>
                </button>
              </div>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 ml-auto">
          {isHome && (
            <div
              className="inline-flex items-center p-0.5 rounded-lg bg-surface border border-subtle text-[12px]"
              role="group"
              aria-label="Home view mode"
            >
              <button
                type="button"
                onClick={() => onToggleHomeFoldersOnly(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition ${
                  homeFoldersOnly
                    ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                <Folder className="w-3.5 h-3.5" />
                <span>Folders Only</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleHomeFoldersOnly(false)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition ${
                  !homeFoldersOnly
                    ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>All Files</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setCreating(true);
              setNewName('');
            }}
            className="btn-primary px-3 py-1.5 rounded-lg text-[12.5px] font-medium inline-flex items-center gap-1.5"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{activeFolderId ? 'New Subfolder' : 'New Folder'}</span>
          </button>
        </div>
      </div>

      {/* Inline Create Folder Bar */}
      {creating && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-surface border border-[var(--accent)] max-w-md animate-scale-in">
          <Folder className="w-4 h-4 text-[var(--accent)] shrink-0 ml-1" />
          <input
            autoFocus
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreate();
              if (e.key === 'Escape') {
                setCreating(false);
                setNewName('');
              }
            }}
            placeholder={activeFolderId ? 'Subfolder name…' : 'New folder name…'}
            className="field-input flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-sm"
          />
          <button
            type="button"
            onClick={handleCreate}
            className="btn-primary px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            Create
          </button>
          <button
            type="button"
            onClick={() => {
              setCreating(false);
              setNewName('');
            }}
            className="btn-ghost p-1.5 rounded-lg text-muted"
            aria-label="Cancel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Google Drive Folder Cards Grid */}
      {currentFolders.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
              {activeFolderId ? 'Subfolders' : 'Folders'} ({currentFolders.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {currentFolders.map((folder) => {
              const itemCount = countItemsInFolder(folder.id);
              const subCount = countSubfolders(folder.id);
              const isDragOver = dragOverId === folder.id;
              const isRenaming = renamingId === folder.id;

              return (
                <div
                  key={folder.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverId(folder.id);
                  }}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverId(null);
                    const itemId = e.dataTransfer.getData('text/omnivault-item');
                    if (itemId) onDropItemToFolder(itemId, folder.id);
                  }}
                  className={`group relative rounded-xl bg-surface border transition-all duration-150 ${
                    isDragOver
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent)] bg-[var(--accent-soft)] scale-[1.01]'
                      : 'border-subtle hover:border-default hover:bg-elevated'
                  }`}
                >
                  {isRenaming ? (
                    <div className="p-3 flex items-center gap-1.5">
                      <input
                        autoFocus
                        type="text"
                        value={renameVal}
                        onChange={(e) => setRenameVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRename(folder.id);
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        className="field-input flex-1 min-w-0 rounded-lg px-2 py-1 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleRename(folder.id)}
                        className="btn-primary p-1.5 rounded-lg"
                        title="Save name"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingId(null)}
                        className="btn-ghost p-1.5 rounded-lg"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 p-3">
                      <button
                        type="button"
                        onClick={() => onSelectNav(`folder:${folder.id}`)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-subtle"
                          style={{ backgroundColor: `${folder.color}1f`, color: folder.color }}
                        >
                          {isDragOver ? (
                            <FolderOpen className="w-5 h-5" />
                          ) : (
                            <Folder className="w-5 h-5" fill="currentColor" fillOpacity={0.2} />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-semibold text-primary truncate">
                            {folder.name}
                          </div>
                          <div className="text-[11.5px] text-muted tabular-nums mt-0.5">
                            {itemCount} {itemCount === 1 ? 'file' : 'files'}
                            {subCount > 0 ? ` · ${subCount} ${subCount === 1 ? 'folder' : 'folders'}` : ''}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRenamingId(folder.id);
                            setRenameVal(folder.name);
                          }}
                          title="Rename folder"
                          className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-muted-fill transition"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteFolder(folder.id);
                          }}
                          title="Delete folder"
                          className="p-1.5 rounded-lg text-muted hover:text-rose-400 hover:bg-muted-fill transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : isHome && homeFoldersOnly ? (
        <div className="rounded-2xl border border-dashed border-default bg-surface/60 px-6 py-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] mx-auto flex items-center justify-center">
            <FolderPlus className="w-6 h-6" />
          </div>
          <h3 className="text-[16px] font-semibold text-primary">Your Drive is ready</h3>
          <p className="text-[13.5px] text-muted max-w-md mx-auto">
            Create folders to organize your notes, spreadsheets, files, and projects—or switch to <strong>All Files</strong> to view unfiled items.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="btn-primary px-4 py-2 rounded-xl text-[13px] font-medium inline-flex items-center gap-1.5"
            >
              <FolderPlus className="w-4 h-4" />
              Create First Folder
            </button>
            <button
              type="button"
              onClick={() => onToggleHomeFoldersOnly(false)}
              className="btn-ghost px-4 py-2 rounded-xl text-[13px] font-medium border border-subtle"
            >
              View All Files ({activeItems.length})
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
