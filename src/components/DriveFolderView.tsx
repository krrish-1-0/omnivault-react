import { useState, type CSSProperties } from 'react';
import {
  Check,
  ChevronRight,
  Folder,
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
  onUpdateFolderStyle: (id: string, patch: { color?: string; icon?: string }) => void;
  onArrangeUnfiled: () => void;
  onDeleteFolder: (id: string) => void;
  onDropItemToFolder: (itemId: string, folderId: string) => void;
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

  return (
    <section className="space-y-5" aria-label="Drive Folders">
      {/* Vibrant Colorful My Drive Hero Banner (Folders-Only Home Screen) */}
      {isHome && homeFoldersOnly && (
        <div
          className="relative overflow-hidden rounded-2xl border p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-lg"
          style={{
            borderColor: 'rgba(139, 92, 246, 0.35)',
            background:
              'linear-gradient(135deg, rgba(236,72,153,0.18) 0%, rgba(99,102,241,0.20) 48%, rgba(6,182,212,0.18) 100%)',
          }}
        >
          <div className="flex items-center gap-4 min-w-0">
            <span
              className="w-12 h-12 rounded-2xl btn-primary flex items-center justify-center shrink-0"
              style={{ boxShadow: '0 8px 24px -6px rgba(139, 92, 246, 0.65)' }}
            >
              <HardDrive className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[18px] sm:text-[20px] font-bold tracking-tight text-primary">
                  My Drive
                </h2>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 tabular-nums">
                  {currentFolders.length} {currentFolders.length === 1 ? 'Folder' : 'Folders'}
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 tabular-nums">
                  {activeItems.length} {activeItems.length === 1 ? 'Prompt' : 'Prompts & Files'}
                </span>
              </div>
              <p className="text-[13px] text-secondary mt-1">
                All prompt titles are listed under their folders. Open a folder to edit or copy its prompts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setCreating(true);
              setNewName('');
              setNewIcon('folder');
              setNewColor(DRIVE_PALETTE[folders.length % DRIVE_PALETTE.length].hex);
            }}
            className="btn-primary px-4 py-2.5 rounded-xl text-[13px] inline-flex items-center gap-1.5 shrink-0"
          >
            <FolderPlus className="w-4 h-4" />
            <span>New Folder</span>
          </button>
        </div>
      )}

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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-medium transition max-w-[200px] ${
                    isLast
                      ? 'text-primary border shadow-sm'
                      : 'text-secondary hover:text-primary hover:bg-muted-fill'
                  }`}
                  style={
                    isLast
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
          {isHome && (
            <button
              type="button"
              onClick={onArrangeUnfiled}
              title="Organize all unfiled notes & files into folders without deleting anything"
              className="btn-secondary px-3 py-1.5 rounded-xl text-[12.5px] inline-flex items-center gap-1.5 text-primary hover:border-[var(--accent-border)]"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>{unfiledCount > 0 ? `Arrange All (${unfiledCount})` : 'Arrange: Video → Learning → Etc.'}</span>
            </button>
          )}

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

      {/* Inline Create Folder Bar with Name, Icon & Color Picker */}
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

          {/* Icon Picker */}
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

          {/* Color Picker */}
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

      {/* Vibrant Colorful Folder Cards Grid */}
      {currentFolders.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
              {activeFolderId ? 'Subfolders' : 'Folders'} ({currentFolders.length})
            </h2>
          </div>

          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${
              isHome && homeFoldersOnly
                ? 'lg:grid-cols-2 xl:grid-cols-4 gap-4'
                : 'md:grid-cols-3 lg:grid-cols-4 gap-3.5'
            }`}
          >
            {currentFolders.map((folder) => {
              const itemCount = countItemsInFolder(folder.id);
              const subCount = countSubfolders(folder.id);
              const isDragOver = dragOverId === folder.id;
              const isRenaming = renamingId === folder.id;
              const isPickingStyle = stylePickerId === folder.id;
              const cardStyle: CSSProperties = {
                ['--folder-color' as string]: folder.color,
                borderColor: isDragOver ? folder.color : `${folder.color}42`,
                background: isDragOver
                  ? `linear-gradient(145deg, ${folder.color}32 0%, ${folder.color}16 100%)`
                  : `linear-gradient(145deg, ${folder.color}22 0%, ${folder.color}0c 52%, var(--bg-surface) 100%)`,
              };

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
                  style={cardStyle}
                  className={`drive-folder-card group relative rounded-2xl border overflow-hidden ${
                    isDragOver ? 'ring-2 ring-[var(--accent)] scale-[1.01]' : ''
                  }`}
                >
                  {/* Vivid Top Gradient Bar */}
                  <div
                    className="h-1 w-full"
                    style={{
                      background: `linear-gradient(90deg, ${folder.color}, ${folder.color}bb 65%, ${folder.color}44)`,
                    }}
                  />

                  {isRenaming ? (
                    <div className="p-4 flex items-center gap-1.5">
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
                    <div className={`relative ${isHome && homeFoldersOnly ? 'p-4 sm:p-5 space-y-3.5' : 'p-3.5 space-y-2.5'}`}>
                      <button
                        type="button"
                        onClick={() => onSelectNav(`folder:${folder.id}`)}
                        className="flex items-center gap-3.5 min-w-0 w-full text-left"
                      >
                        <span
                          className={`${
                            isHome && homeFoldersOnly ? 'w-12 h-12 rounded-2xl' : 'w-11 h-11 rounded-xl'
                          } flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-108`}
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
                            className={isHome && homeFoldersOnly ? 'w-6 h-6' : 'w-5 h-5'}
                          />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`${
                              isHome && homeFoldersOnly ? 'text-[15.5px]' : 'text-[14.5px]'
                            } font-semibold text-primary whitespace-normal break-words leading-snug`}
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
                              {itemCount} {itemCount === 1 ? 'item' : 'items'}
                            </span>
                            {subCount > 0 && (
                              <span className="text-[11.5px] text-muted tabular-nums">
                                · {subCount} {subCount === 1 ? 'folder' : 'folders'}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      {/* Hover actions float cleanly on top so folder titles never truncate at rest */}
                      <div className="absolute right-2.5 top-2.5 hidden group-hover:flex focus-within:flex items-center gap-0.5 bg-surface/95 backdrop-blur-sm border border-subtle rounded-lg p-0.5 shadow-sm z-10">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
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

                      {!isPickingStyle && (() => {
                        const previews = getFolderPreviewTitles(folder.id);
                        if (previews.length === 0) return null;
                        return (
                          <div
                            className="space-y-1.5 pt-2.5 border-t"
                            style={{ borderColor: folder.color + '28' }}
                            aria-label={'Prompts in ' + folder.name}
                          >
                            {previews.map((title) => (
                              <button
                                key={title}
                                type="button"
                                onClick={() => onSelectNav(('folder:' + folder.id) as ActiveNav)}
                                title={title}
                                className="w-full min-w-0 flex items-start gap-2 text-left text-[12px] leading-5 text-secondary hover:text-primary transition"
                              >
                                <span
                                  className="w-1.5 h-1.5 mt-[7px] rounded-full shrink-0"
                                  style={{ backgroundColor: folder.color }}
                                />
                                <span className="min-w-0 whitespace-normal break-words">{title}</span>
                              </button>
                            ))}
                          </div>
                        );
                      })()}

                      {isPickingStyle && (
                        <div className="space-y-2.5 pt-2.5 border-t border-subtle animate-fade-up">
                          {/* Icon swatches */}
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
                          {/* Color swatches */}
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
            Create folders with custom icons and colors to organize your notes, spreadsheets, files, and projects.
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
