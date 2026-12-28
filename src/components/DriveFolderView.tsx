import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  Palette,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import type { ActiveNav, VaultFolder, VaultItem } from '../types/vault';

const DRIVE_PALETTE = [
  { name: 'Cobalt', hex: '#3b82f6' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Violet', hex: '#8b5cf6' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Pink', hex: '#ec4899' },
];

interface DriveFolderViewProps {
  activeNav: ActiveNav;
  activeFolderId: string | null;
  folders: VaultFolder[];
  items: VaultItem[];
  homeFoldersOnly: boolean;
  onToggleHomeFoldersOnly: (val: boolean) => void;
  onSelectNav: (nav: ActiveNav) => void;
  onCreateFolder: (name: string, color?: string, parentId?: string | null) => void;
  onRenameFolder: (id: string, name: string) => void;
  onUpdateFolderColor: (id: string, color: string) => void;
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
  onUpdateFolderColor,
  onDeleteFolder,
  onDropItemToFolder,
}: DriveFolderViewProps) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(DRIVE_PALETTE[0].hex);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [colorPickerId, setColorPickerId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const isHome = activeNav === 'all';
  const isFolderView = activeNav.startsWith('folder:');
  if (!isHome && !isFolderView) return null;

  const activeItems = items.filter((i) => !i.trashed);
  const folderIdSet = new Set(folders.map((f) => f.id));

  const currentFolders = activeFolderId
    ? folders.filter((f) => f.parentId === activeFolderId)
    : folders.filter((f) => !f.parentId || !folderIdSet.has(f.parentId));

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
      onCreateFolder(trimmed, newColor, activeFolderId);
      const nextIdx = (folders.length + 1) % DRIVE_PALETTE.length;
      setNewColor(DRIVE_PALETTE[nextIdx].hex);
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
    <section className="space-y-4" aria-label="Drive Folders">
      {/* Google Drive Breadcrumb & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-subtle">
        <nav className="flex items-center flex-wrap gap-1 text-[13.5px]" aria-label="Folder path">
          <button
            type="button"
            onClick={() => onSelectNav('all')}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl font-semibold transition ${
              isHome
                ? 'bg-surface text-primary border border-default shadow-sm'
                : 'text-secondary hover:text-primary hover:bg-muted-fill'
            }`}
          >
            <span className="w-5 h-5 rounded-md btn-primary inline-flex items-center justify-center">
              <HardDrive className="w-3 h-3" />
            </span>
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-medium transition max-w-[190px] ${
                    isLast
                      ? 'bg-surface text-primary border border-default shadow-sm'
                      : 'text-secondary hover:text-primary hover:bg-muted-fill'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: crumb.color }}
                  />
                  <span className="truncate">{crumb.name}</span>
                </button>
              </div>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 ml-auto">
          {isHome && (
            <div
              className="inline-flex items-center p-0.5 rounded-xl bg-surface border border-subtle text-[12px]"
              role="group"
              aria-label="Home view mode"
            >
              <button
                type="button"
                onClick={() => onToggleHomeFoldersOnly(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
                  homeFoldersOnly
                    ? 'btn-primary shadow-none'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                <Folder className="w-3.5 h-3.5" />
                <span>Folders</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleHomeFoldersOnly(false)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition ${
                  !homeFoldersOnly
                    ? 'btn-primary shadow-none'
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
              setNewColor(DRIVE_PALETTE[folders.length % DRIVE_PALETTE.length].hex);
            }}
            className="btn-primary px-3.5 py-1.5 rounded-xl text-[12.5px] inline-flex items-center gap-1.5"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{activeFolderId ? 'New Subfolder' : 'New Folder'}</span>
          </button>
        </div>
      </div>

      {/* Inline Create Folder Bar with Color Picker */}
      {creating && (
        <div className="p-3.5 rounded-2xl bg-surface border border-[var(--accent-border)] max-w-lg space-y-3 shadow-popover animate-scale-in">
          <div className="flex items-center gap-2">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${newColor}24`, color: newColor }}
            >
              <Folder className="w-4 h-4" fill="currentColor" fillOpacity={0.25} />
            </span>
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
              className="field-input flex-1 min-w-0 rounded-xl px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={handleCreate}
              className="btn-primary px-3 py-2 rounded-xl text-xs inline-flex items-center gap-1"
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
              className="btn-ghost p-2 rounded-xl text-muted"
              aria-label="Cancel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2 pl-1">
            <span className="text-[11.5px] font-medium text-muted">Color:</span>
            <div className="flex items-center gap-1.5">
              {DRIVE_PALETTE.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.name}
                  onClick={() => setNewColor(swatch.hex)}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    newColor === swatch.hex
                      ? 'scale-115 ring-2 ring-offset-2 ring-offset-[var(--bg-surface)] ring-[var(--text-primary)]'
                      : 'opacity-80 hover:opacity-100 hover:scale-110'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Google Drive Folder Cards Grid */}
      {currentFolders.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
              {activeFolderId ? 'Subfolders' : 'Folders'} ({currentFolders.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {currentFolders.map((folder) => {
              const itemCount = countItemsInFolder(folder.id);
              const subCount = countSubfolders(folder.id);
              const isDragOver = dragOverId === folder.id;
              const isRenaming = renamingId === folder.id;
              const isPickingColor = colorPickerId === folder.id;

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
                  className={`drive-folder-card group relative rounded-2xl border overflow-hidden ${
                    isDragOver
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent)] bg-[var(--accent-soft)] scale-[1.01]'
                      : 'border-subtle hover:border-default'
                  }`}
                >
                  {/* Subtle Colorful Top Accent Strip */}
                  <div
                    className="h-[3px] w-full opacity-85 group-hover:opacity-100 transition-opacity"
                    style={{
                      background: `linear-gradient(90deg, ${folder.color}, ${folder.color}66)`,
                    }}
                  />

                  {isRenaming ? (
                    <div className="p-3.5 flex items-center gap-1.5">
                      <input
                        autoFocus
                        type="text"
                        value={renameVal}
                        onChange={(e) => setRenameVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRename(folder.id);
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        className="field-input flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-sm"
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
                    <div className="p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectNav(`folder:${folder.id}`)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <span
                            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105"
                            style={{
                              backgroundColor: `${folder.color}20`,
                              color: folder.color,
                              border: `1px solid ${folder.color}38`,
                            }}
                          >
                            {isDragOver ? (
                              <FolderOpen className="w-5 h-5" />
                            ) : (
                              <Folder className="w-5 h-5" fill="currentColor" fillOpacity={0.25} />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[14.5px] font-semibold text-primary truncate">
                              {folder.name}
                            </div>
                            <div className="text-[12px] text-muted tabular-nums mt-0.5">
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
                              setColorPickerId(isPickingColor ? null : folder.id);
                            }}
                            title="Change folder color"
                            className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-muted-fill transition"
                          >
                            <Palette className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setColorPickerId(null);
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

                      {isPickingColor && (
                        <div className="flex items-center justify-between pt-2 border-t border-subtle animate-fade-up">
                          <div className="flex items-center gap-1.5">
                            {DRIVE_PALETTE.map((swatch) => (
                              <button
                                key={swatch.hex}
                                type="button"
                                title={swatch.name}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onUpdateFolderColor(folder.id, swatch.hex);
                                  setColorPickerId(null);
                                }}
                                className={`w-4 h-4 rounded-full transition-transform hover:scale-125 ${
                                  folder.color === swatch.hex
                                    ? 'ring-2 ring-offset-1 ring-offset-[var(--bg-surface)] ring-[var(--text-primary)]'
                                    : ''
                                }`}
                                style={{ backgroundColor: swatch.hex }}
                              />
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setColorPickerId(null);
                            }}
                            className="text-muted hover:text-primary p-0.5"
                            aria-label="Close color picker"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : isHome && homeFoldersOnly ? (
        <div className="rounded-2xl border border-dashed border-default bg-surface/70 px-6 py-14 text-center space-y-3.5">
          <div className="w-13 h-13 rounded-2xl btn-primary mx-auto flex items-center justify-center">
            <FolderPlus className="w-6 h-6" />
          </div>
          <h3 className="text-[17px] font-semibold text-primary">Your Drive is ready</h3>
          <p className="text-[13.5px] text-muted max-w-md mx-auto">
            Create color-coded folders to organize your notes, spreadsheets, files, and projects—or switch to <strong>All Files</strong> to view everything.
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="btn-primary px-4 py-2 rounded-xl text-[13px] inline-flex items-center gap-1.5"
            >
              <FolderPlus className="w-4 h-4" />
              Create First Folder
            </button>
            <button
              type="button"
              onClick={() => onToggleHomeFoldersOnly(false)}
              className="btn-secondary px-4 py-2 rounded-xl text-[13px]"
            >
              View All Files ({activeItems.length})
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
