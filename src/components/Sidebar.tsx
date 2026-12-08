import { useState } from 'react';
import {
  Archive,
  BarChart3,
  Check,
  Columns3,
  Download,
  Folder,
  FolderPlus,
  LayoutGrid,
  Pencil,
  Pin,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../constants/categories';
import type { ActiveNav, CategoryId, VaultFolder, VaultItem } from '../types/vault';
import { CategoryIcon } from './CategoryIcon';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  activeNav: ActiveNav;
  onSelectNav: (nav: ActiveNav) => void;
  items: VaultItem[];
  folders: VaultFolder[];
  onCreateFolder: (name: string) => void;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onDropItemToFolder: (itemId: string, folderId: string) => void;
  onExportAllZip: () => void;
  onExportBackupJson: () => void;
  onImportBackupJson: (file: File) => void;
}

export function Sidebar({
  open,
  onClose,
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
}: SidebarProps) {
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

  const activeItems = items.filter((i) => !i.trashed);
  const starredCount = activeItems.filter((i) => i.starred).length;
  const pinnedCount = activeItems.filter((i) => i.pinned).length;
  const trashCount = items.filter((i) => i.trashed).length;

  const categoryCount = (catId: CategoryId) =>
    activeItems.filter((i) => i.category === catId).length;

  const folderCount = (folderId: string) =>
    activeItems.filter((i) => i.folderId === folderId).length;

  const handleSelect = (nav: ActiveNav) => {
    onSelectNav(nav);
    onClose();
  };

  const submitNewFolder = () => {
    if (newFolderName.trim()) {
      onCreateFolder(newFolderName.trim());
    }
    setNewFolderName('');
    setCreatingFolder(false);
  };

  const submitRename = (id: string) => {
    if (renameValue.trim()) {
      onRenameFolder(id, renameValue.trim());
    }
    setRenamingId(null);
  };

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 max-w-[82vw] bg-sidebar border-r border-subtle flex flex-col transform transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-3.5 border-b border-subtle flex items-center justify-between lg:hidden">
          <span className="font-bold text-sm">Workspace Navigation</span>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg btn-ghost">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 flex-1 overflow-y-auto space-y-5">
          {/* Workspace Views */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted px-2.5 mb-1.5">
              Workspace
            </div>
            <nav className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleSelect('all')}
                className={`nav-item w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-sm ${
                  activeNav === 'all' ? 'active' : ''
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutGrid className="w-4 h-4" /> All Items
                </span>
                <span className="text-xs px-1.5 py-0.5 rounded-md bg-input text-muted">
                  {activeItems.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelect('pinned')}
                className={`nav-item w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-sm ${
                  activeNav === 'pinned' ? 'active' : ''
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Pin className="w-4 h-4 text-cyan-400" /> Pinned
                </span>
                <span className="text-xs px-1.5 py-0.5 rounded-md bg-input text-muted">
                  {pinnedCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelect('starred')}
                className={`nav-item w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-sm ${
                  activeNav === 'starred' ? 'active' : ''
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Star className="w-4 h-4 text-amber-400" /> Starred
                </span>
                <span className="text-xs px-1.5 py-0.5 rounded-md bg-input text-muted">
                  {starredCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelect('board')}
                className={`nav-item w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-sm ${
                  activeNav === 'board' ? 'active' : ''
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Columns3 className="w-4 h-4 text-indigo-400" /> Category Board
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelect('insights')}
                className={`nav-item w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-sm ${
                  activeNav === 'insights' ? 'active' : ''
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <BarChart3 className="w-4 h-4 text-cyan-400" /> Insights
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelect('trash')}
                className={`nav-item w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-sm ${
                  activeNav === 'trash' ? 'active' : ''
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Trash2 className="w-4 h-4 text-rose-400" /> Trash Bin
                </span>
                <span className="text-xs px-1.5 py-0.5 rounded-md bg-input text-muted">
                  {trashCount}
                </span>
              </button>
            </nav>
          </div>

          {/* Folders */}
          <div>
            <div className="flex items-center justify-between px-2.5 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Folders
              </span>
              <button
                type="button"
                onClick={() => setCreatingFolder((v) => !v)}
                title="Create New Folder"
                className="text-cyan-400 hover:text-cyan-300 p-1 rounded-md hover:bg-card transition"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </div>

            {creatingFolder && (
              <div className="flex items-center gap-1 px-2 mb-2">
                <input
                  autoFocus
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitNewFolder();
                    if (e.key === 'Escape') setCreatingFolder(false);
                  }}
                  placeholder="Folder name..."
                  className="flex-1 min-w-0 bg-input border border-subtle rounded-lg px-2 py-1 text-xs text-primary focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  onClick={submitNewFolder}
                  className="p-1 rounded-md bg-cyan-500 text-white"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="space-y-0.5">
              {folders.map((folder) => {
                const navKey: ActiveNav = `folder:${folder.id}`;
                const isActive = activeNav === navKey;
                const isDragOver = dragOverFolderId === folder.id;

                return (
                  <div
                    key={folder.id}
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
                    className={`group flex items-center justify-between px-2.5 py-1.5 rounded-xl text-sm transition ${
                      isDragOver
                        ? 'ring-2 ring-cyan-400 bg-cyan-500/15'
                        : isActive
                          ? 'nav-item active'
                          : 'nav-item'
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
                          className="flex-1 min-w-0 bg-input border border-subtle rounded-md px-1.5 py-0.5 text-xs text-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => submitRename(folder.id)}
                          className="p-1 text-emerald-400"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSelect(navKey)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left"
                        >
                          <Folder className="w-4 h-4 shrink-0" style={{ color: folder.color }} />
                          <span className="truncate">{folder.name}</span>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(folder.id);
                              setRenameValue(folder.name);
                            }}
                            title="Rename folder"
                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-input text-muted hover:text-primary transition"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteFolder(folder.id)}
                            title="Delete folder"
                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-input text-muted hover:text-rose-400 transition"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                          <span className="text-xs px-1.5 py-0.5 rounded-md bg-input text-muted">
                            {folderCount(folder.id)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Auto-Categories */}
          <div>
            <div className="flex items-center justify-between px-2.5 mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Auto-Categories
              </span>
              <span className="text-[10px] text-cyan-400 font-medium">Smart</span>
            </div>
            <div className="space-y-0.5">
              {CATEGORIES.map((cat) => {
                const navKey: ActiveNav = `category:${cat.id}`;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelect(navKey)}
                    className={`nav-item w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-sm ${
                      activeNav === navKey ? 'active' : ''
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <CategoryIcon name={cat.iconName} className={`w-4 h-4 shrink-0 ${cat.color}`} />
                      <span className="truncate">{cat.short}</span>
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded-md bg-input text-muted">
                      {categoryCount(cat.id)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-3 border-t border-subtle space-y-2">
          <button
            type="button"
            onClick={onExportAllZip}
            className="w-full py-2 px-3 rounded-xl text-xs font-semibold btn-ghost flex items-center justify-center gap-1.5"
          >
            <Archive className="w-3.5 h-3.5 text-cyan-400" />
            Export All as ZIP
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onExportBackupJson}
              className="py-1.5 px-2 rounded-lg text-[11px] font-medium btn-ghost flex items-center justify-center gap-1"
              title="Download full JSON backup"
            >
              <Download className="w-3 h-3 text-emerald-400" />
              Backup
            </button>
            <label
              className="py-1.5 px-2 rounded-lg text-[11px] font-medium btn-ghost flex items-center justify-center gap-1 cursor-pointer"
              title="Restore from JSON backup"
            >
              <Upload className="w-3 h-3 text-indigo-400" />
              Restore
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
                }}
              />
            </label>
          </div>
        </div>
      </aside>
    </>
  );
}
