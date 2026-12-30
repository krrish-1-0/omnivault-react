import { useState, type CSSProperties } from 'react';
import {
  Check,
  ChevronRight,
  Folder,
  FolderInput,
  FolderPlus,
  HardDrive,
  LayoutGrid,
  Palette,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ActiveNav, VaultFolder, VaultItem } from '../types/vault';
import { sortFoldersByPriority } from '../hooks/useWorkspace';
import { FOLDER_ICON_OPTIONS, FolderIcon } from './FolderIcon';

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
  unfiledCount: number;
  homeFoldersOnly: boolean;
  onToggleHomeFoldersOnly: (val: boolean) => void;
  onSelectNav: (nav: ActiveNav) => void;
  onCreateFolder: (name: string, color?: string, parentId?: string | null, icon?: string) => void;
  onRenameFolder: (id: string, name: string) => void;
  onMoveFolder: (folderId: string, targetParentId: string | null) => void;
  onUpdateFolderStyle: (id: string, patch: { color?: string; icon?: string }) => void;
  onArrangeUnfiled: () => void;
  onDeleteFolder: (id: string) => void;
  onDropItemToFolder: (itemId: string, folderId: string | null) => void;
}

export function DriveFolderView({
  activeNav,
  activeFolderId,
  folders,
  items,
  unfiledCount,
  homeFoldersOnly,
  onToggleHomeFoldersOnly,
  onSelectNav,
  onCreateFolder,
  onRenameFolder,
  onMoveFolder,
  onUpdateFolderStyle,
  onArrangeUnfiled,
  onDeleteFolder,
  onDropItemToFolder,
}: DriveFolderViewProps) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(DRIVE_PALETTE[0].hex);
  const [newIcon, setNewIcon] = useState('folder');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [stylePickerId, setStylePickerId] = useState<string | null>(null);
  const [movePickerId, setMovePickerId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const isHome = activeNav === 'all';
  const isFolderView = activeNav.startsWith('folder:');
  if (!isHome && !isFolderView) return null;

  const activeItems = items.filter((i) => !i.trashed);
  const folderIdSet = new Set(folders.map((f) => f.id));

  const currentFolders = sortFoldersByPriority(
    activeFolderId
      ? folders.filter((f) => f.parentId === activeFolderId)
      : folders.filter((f) => !f.parentId || !folderIdSet.has(f.parentId))
  );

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

  const getFolderPreviewTitles = (folderId: string): string[] => {
    const ids = getDescendantIds(folderId);
    return activeItems
      .filter((i) => i.folderId && ids.has(i.folderId))
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }))
      .slice(0, 5)
      .map((i) => i.title);
  };

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (trimmed) {
      onCreateFolder(trimmed, newColor, activeFolderId, newIcon);
      const nextIdx = (folders.length + 1) % DRIVE_PALETTE.length;
      setNewColor(DRIVE_PALETTE[nextIdx].hex);
      setNewIcon('folder');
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

  const handleDropOnTarget = (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault();
    setDragOverId(null);
    const draggedItemId = e.dataTransfer.getData('text/omnivault-item');
    if (draggedItemId) {
      onDropItemToFolder(draggedItemId, targetFolderId);
      return;
    }
    const draggedFolderId = e.dataTransfer.getData('text/omnivault-folder');
    if (draggedFolderId && draggedFolderId !== targetFolderId) {
      onMoveFolder(draggedFolderId, targetFolderId);
    }
  };

  return (
    <section className="space-y-4" aria-label="Google Drive Folders">
      {/* Google Drive Breadcrumb & Action Bar (Each breadcrumb is a drop target!) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-subtle">
        <nav className="flex items-center flex-wrap gap-1 text-[13.5px]" aria-label="Folder path">
          <button
            type="button"
            onClick={() => onSelectNav('all')}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverId('__root__');
            }}
            onDragLeave={() => setDragOverId(null)}
            onDrop={(e) => handleDropOnTarget(e, null)}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl font-semibold transition ${
              dragOverId === '__root__'
                ? 'ring-2 ring-[var(--accent)] bg-[var(--accent-soft)] text-primary'
                : isHome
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
            const isCrumbDragOver = dragOverId === `crumb:${crumb.id}`;
            return (
              <div key={crumb.id} className="inline-flex items-center gap-1">
                <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
                <button
                  type="button"
                  onClick={() => onSelectNav(`folder:${crumb.id}`)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverId(`crumb:${crumb.id}`);
                  }}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(e) => handleDropOnTarget(e, crumb.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-medium transition max-w-[220px] ${
                    isCrumbDragOver
                      ? 'ring-2 ring-[var(--accent)] bg-[var(--accent-soft)] text-primary'
                      : isLast
                        ? 'text-primary border shadow-sm'
                        : 'text-secondary hover:text-primary hover:bg-muted-fill'
                  }`}
                  style={
                    isLast && !isCrumbDragOver
                      ? {
                          backgroundColor: `${crumb.color}1e`,
                          borderColor: `${crumb.color}55`,
                        }
                      : undefined
                  }
                >
                  <span style={{ color: crumb.color }} className="shrink-0">
                    <FolderIcon name={crumb.icon} className="w-3.5 h-3.5" />
                  </span>
                  <span className="truncate">{crumb.name}</span>
                </button>
              </div>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {isHome && unfiledCount > 0 && (
            <button
              type="button"
              onClick={onArrangeUnfiled}
              title="Auto-sort unfiled prompts into folders"
              className="btn-secondary px-3 py-1.5 rounded-xl text-[12.5px] inline-flex items-center gap-1.5 text-primary hover:border-[var(--accent-border)]"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Organize Unfiled ({unfiledCount})</span>
            </button>
          )}

          {isHome && (
            <div
              className="inline-flex items-center p-0.5 rounded-xl bg-surface border border-subtle text-[12px]"
              role="group"
              aria-label="Drive home view"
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
                <span>Drive View</span>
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
                <span>All Files ({activeItems.length})</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setCreating(true);
              setNewName('');
              setNewIcon('folder');
              setNewColor(DRIVE_PALETTE[folders.length % DRIVE_PALETTE.length].hex);
            }}
            className="btn-primary px-3.5 py-1.5 rounded-xl text-[12.5px] inline-flex items-center gap-1.5"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{activeFolderId ? 'New Subfolder' : 'New Folder'}</span>
          </button>
        </div>
      </div>

      {/* Inline Create Folder Bar */}
      {creating && (
        <div className="p-4 rounded-2xl bg-surface border border-[var(--accent-border)] max-w-xl space-y-3.5 shadow-popover animate-scale-in">
          <div className="flex items-center gap-2">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: `${newColor}28`,
                color: newColor,
                border: `1px solid ${newColor}55`,
              }}
            >
              <FolderIcon name={newIcon} className="w-5 h-5" filled />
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
              placeholder={activeFolderId ? 'Subfolder name…' : 'Folder name…'}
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

          <div className="space-y-1.5">
            <span className="text-[11.5px] font-medium text-muted">Icon</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {FOLDER_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  onClick={() => setNewIcon(opt.id)}
                  className={`p-2 rounded-lg border transition ${
                    newIcon === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-primary'
                      : 'border-subtle bg-input text-secondary hover:text-primary'
                  }`}
                >
                  <FolderIcon name={opt.id} className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11.5px] font-medium text-muted">Color</span>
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

      {/* Google Drive Folder Grid */}
      {currentFolders.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
              {activeFolderId ? 'Subfolders' : 'Folders'} ({currentFolders.length})
            </h2>
            <span className="text-[11.5px] text-muted hidden sm:inline">
              Drag files or folders onto any folder or breadcrumb to move
            </span>
          </div>

          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${
              isHome && homeFoldersOnly
                ? 'lg:grid-cols-3 xl:grid-cols-4 gap-3.5'
                : 'md:grid-cols-3 lg:grid-cols-4 gap-3'
            }`}
          >
            {currentFolders.map((folder) => {
              const itemCount = countItemsInFolder(folder.id);
              const subCount = countSubfolders(folder.id);
              const isDragOver = dragOverId === folder.id;
              const isRenaming = renamingId === folder.id;
              const isPickingStyle = stylePickerId === folder.id;
              const isMoving = movePickerId === folder.id;
              const descendants = getDescendantIds(folder.id);
              const validMoveTargets = folders.filter((f) => !descendants.has(f.id));

              const cardStyle: CSSProperties = {
                ['--folder-color' as string]: folder.color,
                borderColor: isDragOver ? folder.color : `${folder.color}42`,
                background: isDragOver
                  ? `linear-gradient(145deg, ${folder.color}32 0%, ${folder.color}16 100%)`
                  : `linear-gradient(145deg, ${folder.color}1e 0%, ${folder.color}0a 52%, var(--bg-surface) 100%)`,
              };

              return (
                <div
                  key={folder.id}
                  draggable={!isRenaming}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/omnivault-folder', folder.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverId(folder.id);
                  }}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(e) => handleDropOnTarget(e, folder.id)}
                  style={cardStyle}
                  className={`drive-folder-card group relative rounded-2xl border overflow-hidden transition ${
                    isDragOver ? 'ring-2 ring-[var(--accent)] scale-[1.01]' : ''
                  }`}
                >
                  <div
                    className="h-1 w-full"
                    style={{
                      background: `linear-gradient(90deg, ${folder.color}, ${folder.color}bb 65%, ${folder.color}44)`,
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
                    <div className="relative p-3.5 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectNav(`folder:${folder.id}`)}
                        className="flex items-center gap-3 min-w-0 w-full text-left"
                      >
                        <span
                          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
                          style={{
                            background: `linear-gradient(135deg, ${folder.color}3d 0%, ${folder.color}1c 100%)`,
                            color: folder.color,
                            border: `1px solid ${folder.color}60`,
                            boxShadow: `0 6px 18px -6px ${folder.color}88`,
                          }}
                        >
                          <FolderIcon
                            name={folder.icon}
                            open={isDragOver}
                            filled
                            className="w-5 h-5"
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className="text-[14px] font-semibold text-primary whitespace-normal break-words leading-snug"
                            title={folder.name}
                          >
                            {folder.name}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums"
                              style={{
                                backgroundColor: `${folder.color}24`,
                                color: folder.color,
                                border: `1px solid ${folder.color}40`,
                              }}
                            >
                              {itemCount} {itemCount === 1 ? 'file' : 'files'}
                            </span>
                            {subCount > 0 && (
                              <span className="text-[11px] text-muted tabular-nums">
                                · {subCount} {subCount === 1 ? 'subfolder' : 'subfolders'}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      {/* Floating Hover Actions */}
                      <div className="absolute right-2 top-2 hidden group-hover:flex focus-within:flex items-center gap-0.5 bg-surface/95 backdrop-blur-sm border border-subtle rounded-lg p-0.5 shadow-sm z-10">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setStylePickerId(null);
                            setMovePickerId(isMoving ? null : folder.id);
                          }}
                          title="Move folder"
                          className="p-1.5 rounded-md text-muted hover:text-primary hover:bg-muted-fill transition"
                        >
                          <FolderInput className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMovePickerId(null);
                            setStylePickerId(isPickingStyle ? null : folder.id);
                          }}
                          title="Change icon & color"
                          className="p-1.5 rounded-md text-muted hover:text-primary hover:bg-muted-fill transition"
                        >
                          <Palette className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setStylePickerId(null);
                            setMovePickerId(null);
                            setRenamingId(folder.id);
                            setRenameVal(folder.name);
                          }}
                          title="Rename folder"
                          className="p-1.5 rounded-md text-muted hover:text-primary hover:bg-muted-fill transition"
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
                          className="p-1.5 rounded-md text-muted hover:text-rose-400 hover:bg-muted-fill transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Inline Move Folder Picker */}
                      {isMoving && (
                        <div className="pt-2 border-t border-subtle space-y-1.5 animate-fade-up">
                          <div className="flex items-center justify-between text-[11px] text-muted">
                            <span>Move folder into:</span>
                            <button
                              type="button"
                              onClick={() => setMovePickerId(null)}
                              className="hover:text-primary"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                          <select
                            defaultValue={folder.parentId || '__root__'}
                            onChange={(e) => {
                              const val = e.target.value;
                              onMoveFolder(folder.id, val === '__root__' ? null : val);
                              setMovePickerId(null);
                            }}
                            className="field-input w-full rounded-lg px-2 py-1.5 text-xs text-primary"
                          >
                            <option value="__root__" className="bg-surface">
                              My Drive (Root)
                            </option>
                            {validMoveTargets.map((target) => (
                              <option key={target.id} value={target.id} className="bg-surface">
                                {target.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Compact Prompt Preview List in Drive Home View */}
                      {isHome && homeFoldersOnly && !isPickingStyle && !isMoving && (() => {
                        const previews = getFolderPreviewTitles(folder.id);
                        if (previews.length === 0) return null;
                        return (
                          <div
                            className="space-y-1 pt-2 border-t"
                            style={{ borderColor: `${folder.color}26` }}
                            aria-label={`Files in ${folder.name}`}
                          >
                            {previews.map((title, idx) => (
                              <button
                                key={`${folder.id}-${idx}`}
                                type="button"
                                onClick={() => onSelectNav(`folder:${folder.id}`)}
                                title={title}
                                className="w-full min-w-0 flex items-center gap-2 text-left text-[11.5px] leading-5 text-secondary hover:text-primary transition"
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full shrink-0"
                                  style={{ backgroundColor: folder.color }}
                                />
                                <span className="truncate">{title}</span>
                              </button>
                            ))}
                            {itemCount > previews.length && (
                              <button
                                type="button"
                                onClick={() => onSelectNav(`folder:${folder.id}`)}
                                className="text-[11px] font-medium text-accent hover:underline pt-0.5"
                              >
                                +{itemCount - previews.length} more…
                              </button>
                            )}
                          </div>
                        );
                      })()}

                      {isPickingStyle && (
                        <div className="space-y-2.5 pt-2.5 border-t border-subtle animate-fade-up">
                          <div className="flex flex-wrap items-center gap-1">
                            {FOLDER_ICON_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                title={opt.label}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onUpdateFolderStyle(folder.id, { icon: opt.id });
                                }}
                                className={`p-1.5 rounded-md transition ${
                                  (folder.icon || 'folder') === opt.id
                                    ? 'bg-[var(--accent-soft)] text-primary ring-1 ring-[var(--accent)]'
                                    : 'text-muted hover:text-primary hover:bg-muted-fill'
                                }`}
                              >
                                <FolderIcon name={opt.id} className="w-3.5 h-3.5" />
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              {DRIVE_PALETTE.map((swatch) => (
                                <button
                                  key={swatch.hex}
                                  type="button"
                                  title={swatch.name}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUpdateFolderStyle(folder.id, { color: swatch.hex });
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
                                setStylePickerId(null);
                              }}
                              className="text-muted hover:text-primary p-0.5"
                              aria-label="Done"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : isHome && homeFoldersOnly && unfiledCount === 0 ? (
        <div className="rounded-2xl border border-dashed border-default bg-surface/70 px-6 py-14 text-center space-y-3.5">
          <div className="w-13 h-13 rounded-2xl btn-primary mx-auto flex items-center justify-center">
            <FolderPlus className="w-6 h-6" />
          </div>
          <h3 className="text-[17px] font-semibold text-primary">Your Drive is ready</h3>
          <p className="text-[13.5px] text-muted max-w-md mx-auto">
            Create folders with custom icons and colors to organize your prompts, notes, spreadsheets, and files.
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
          </div>
        </div>
      ) : null}
    </section>
  );
}
