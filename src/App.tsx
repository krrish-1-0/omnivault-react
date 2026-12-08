import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckSquare,
  FolderInput,
  Pin,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useWorkspace } from './hooks/useWorkspace';
import type { CategoryId, SortBy, TemplateDef, VaultItem } from './types/vault';
import { exportItemsAsZIP, exportWorkspaceBackupJSON } from './utils/exporters';
import { CategoryBoardView, InsightsView } from './components/BoardAndInsights';
import { HeaderBar } from './components/HeaderBar';
import { ItemCard } from './components/ItemCard';
import { ItemEditorModal } from './components/ItemEditorModal';
import {
  CommandPaletteModal,
  HelpModal,
  ShareModal,
  SketchpadModal,
  TemplatesModal,
} from './components/Modals';
import { QuickCapture } from './components/QuickCapture';
import { Sidebar } from './components/Sidebar';

export function App() {
  const {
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
    deleteFolder,
    importFiles,
    importBackupJSON,
  } = useWorkspace();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showSketchpad, setShowSketchpad] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [shareTargetItem, setShareTargetItem] = useState<VaultItem | null | undefined>(undefined);
  const [globalDragOver, setGlobalDragOver] = useState(false);

  // Global Ctrl+K / Esc shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      } else if (e.key === 'Escape') {
        setShowCommandPalette(false);
        setShowSketchpad(false);
        setShowTemplates(false);
        setShowHelp(false);
        setShareTargetItem(undefined);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const items = state?.items || [];
  const folders = state?.folders || [];
  const prefs = state?.prefs || {
    theme: 'dark' as const,
    viewMode: 'grid' as const,
    sortBy: 'updated' as const,
    activeNav: 'all' as const,
  };

  const editingItem = useMemo(
    () => items.find((i) => i.id === editingItemId) || null,
    [items, editingItemId]
  );

  // Filtered + Sorted items
  const visibleItems = useMemo(() => {
    const nav = prefs.activeNav;
    let list = items.filter((item) => {
      if (nav === 'trash') return item.trashed;
      if (item.trashed) return false;
      if (nav === 'starred' && !item.starred) return false;
      if (nav === 'pinned' && !item.pinned) return false;
      if (nav.startsWith('folder:') && item.folderId !== nav.slice(7)) return false;
      if (nav.startsWith('category:') && item.category !== nav.slice(9)) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          item.title.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      switch (prefs.sortBy) {
        case 'created':
          return b.createdAt - a.createdAt;
        case 'title':
          return a.title.localeCompare(b.title);
        case 'size':
          return (b.fileSize || b.content.length) - (a.fileSize || a.content.length);
        default:
          return b.updatedAt - a.updatedAt;
      }
    });

    return list;
  }, [items, prefs.activeNav, prefs.sortBy, categoryFilter, searchQuery]);

  const activeFolderId = prefs.activeNav.startsWith('folder:')
    ? prefs.activeNav.slice(7)
    : null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleNewNote = () => {
    const item = createItem({
      title: 'Untitled Note',
      content: '',
      type: 'note',
      folderId: activeFolderId,
    });
    setEditingItemId(item.id);
  };

  const handleNewCsv = () => {
    const item = createItem({
      title: 'New Spreadsheet',
      content: 'Item,Quantity,Price,Total\nSample,1,100,100',
      type: 'csv',
      category: 'Spreadsheets & Data',
      folderId: activeFolderId,
    });
    setEditingItemId(item.id);
  };

  const handleUseTemplate = (tpl: TemplateDef) => {
    const item = createItem({
      title: tpl.name,
      content: tpl.content,
      type: tpl.type,
      category: tpl.category,
      tags: tpl.tags,
      folderId: activeFolderId,
    });
    setEditingItemId(item.id);
    pushToast(`Created from "${tpl.name}" template`, 'success');
  };

  const viewTitle = (() => {
    const nav = prefs.activeNav;
    if (nav === 'all') return 'All Workspace Items';
    if (nav === 'pinned') return 'Pinned Items';
    if (nav === 'starred') return 'Starred Items';
    if (nav === 'board') return 'Category Board';
    if (nav === 'insights') return 'Workspace Insights';
    if (nav === 'trash') return 'Trash Bin';
    if (nav.startsWith('folder:')) {
      return folders.find((f) => f.id === nav.slice(7))?.name || 'Folder';
    }
    if (nav.startsWith('category:')) return nav.slice(9);
    return 'OmniVault';
  })();

  if (!state) {
    return (
      <div className="min-h-screen bg-app text-primary flex items-center justify-center text-sm">
        Loading OmniVault Workspace...
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col bg-app text-primary"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setGlobalDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setGlobalDragOver(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files?.length) {
          e.preventDefault();
          setGlobalDragOver(false);
          importFiles(e.dataTransfer.files, activeFolderId);
        } else {
          setGlobalDragOver(false);
        }
      }}
    >
      {/* Global File Drop Overlay */}
      {globalDragOver && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="border-2 border-dashed border-cyan-400 rounded-3xl p-10 max-w-md w-full text-center bg-sidebar shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center mx-auto mb-4">
              <UploadCloud className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-primary mb-2">Drop Any File Here</h2>
            <p className="text-sm text-secondary">
              CSV, PDF, Images, Code, Text, JSON — OmniVault auto-categorizes and saves everything instantly.
            </p>
          </div>
        </div>
      )}

      <HeaderBar
        syncStatus={syncStatus}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewMode={prefs.viewMode}
        onViewModeChange={(viewMode) => updatePrefs({ viewMode })}
        theme={prefs.theme}
        onToggleTheme={() => updatePrefs({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}
        onAutoArrange={autoArrangeAll}
        onOpenCommandPalette={() => setShowCommandPalette(true)}
        onOpenHelp={() => setShowHelp(true)}
        onOpenShare={() => setShareTargetItem(editingItem)}
        onUploadFiles={(files) => importFiles(files, activeFolderId)}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
      />

      <div className="flex-1 flex min-h-0 relative">
        <Sidebar
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          activeNav={prefs.activeNav}
          onSelectNav={(activeNav) => {
            updatePrefs({ activeNav });
            setSelectedIds([]);
          }}
          items={items}
          folders={folders}
          onCreateFolder={(name) => createFolder(name)}
          onRenameFolder={renameFolder}
          onDeleteFolder={deleteFolder}
          onDropItemToFolder={(itemId, folderId) => moveItemsToFolder([itemId], folderId)}
          onExportAllZip={() => {
            const active = items.filter((i) => !i.trashed);
            exportItemsAsZIP(active, folders, 'OmniVault-Workspace');
            pushToast(`Exported ${active.length} items as ZIP`, 'success');
          }}
          onExportBackupJson={() => {
            exportWorkspaceBackupJSON(state);
            pushToast('Downloaded full JSON backup', 'success');
          }}
          onImportBackupJson={importBackupJSON}
        />

        <main className="flex-1 flex flex-col min-w-0">
          <QuickCapture
            onQuickSave={(text) => {
              createItem({ content: text, folderId: activeFolderId });
              pushToast('Saved & auto-categorized!', 'success');
            }}
            onNewNote={handleNewNote}
            onNewCsv={handleNewCsv}
            onOpenSketchpad={() => setShowSketchpad(true)}
            onOpenTemplates={() => setShowTemplates(true)}
            activeCategoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onToast={pushToast}
          />

          {/* View Toolbar + Bulk Bar */}
          <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h1 className="font-bold text-base sm:text-lg">{viewTitle}</h1>
              {prefs.activeNav !== 'board' && prefs.activeNav !== 'insights' && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-card border border-subtle text-muted">
                  {visibleItems.length}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.length > 0 && (
                <div className="flex items-center gap-1.5 bg-cyan-500/10 border border-cyan-500/30 rounded-xl px-2.5 py-1 text-xs">
                  <span className="font-semibold text-cyan-300">{selectedIds.length} selected</span>
                  <button
                    type="button"
                    onClick={() => {
                      const sel = items.filter((i) => selectedIds.includes(i.id));
                      exportItemsAsZIP(sel, folders, 'OmniVault-Selection');
                      pushToast(`Exported ${sel.length} items as ZIP`, 'success');
                    }}
                    className="px-2 py-0.5 rounded bg-card hover:bg-card-hover text-primary flex items-center gap-1"
                  >
                    <Archive className="w-3 h-3 text-cyan-400" /> ZIP
                  </button>
                  {folders.length > 0 && prefs.activeNav !== 'trash' && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          moveItemsToFolder(selectedIds, e.target.value === 'none' ? null : e.target.value);
                          setSelectedIds([]);
                        }
                      }}
                      className="bg-card border border-subtle rounded px-1.5 py-0.5 text-[11px]"
                    >
                      <option value="" disabled>
                        Move to...
                      </option>
                      <option value="none">Unfiled</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {prefs.activeNav === 'trash' ? (
                    <button
                      type="button"
                      onClick={() => {
                        restoreItems(selectedIds);
                        setSelectedIds([]);
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Restore
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        trashItems(selectedIds);
                        setSelectedIds([]);
                      }}
                      className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Trash
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="p-0.5 text-muted hover:text-primary"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {prefs.activeNav === 'trash' && visibleItems.length > 0 && (
                <button
                  type="button"
                  onClick={emptyTrash}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-semibold hover:bg-rose-500/25"
                >
                  Empty Trash
                </button>
              )}

              {prefs.activeNav !== 'board' && prefs.activeNav !== 'insights' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds(
                        selectedIds.length === visibleItems.length
                          ? []
                          : visibleItems.map((i) => i.id)
                      )
                    }
                    className="btn-ghost px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-1"
                    title="Select / Deselect All"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {selectedIds.length === visibleItems.length && visibleItems.length > 0
                        ? 'Deselect'
                        : 'Select All'}
                    </span>
                  </button>

                  <select
                    value={prefs.sortBy}
                    onChange={(e) => updatePrefs({ sortBy: e.target.value as SortBy })}
                    className="bg-card border border-subtle rounded-xl px-2.5 py-1.5 text-xs text-secondary focus:outline-none focus:border-cyan-500"
                  >
                    <option value="updated">Sort: Recently Updated</option>
                    <option value="created">Sort: Recently Created</option>
                    <option value="title">Sort: Title A–Z</option>
                    <option value="size">Sort: Size</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Main Content Canvas */}
          <div className="flex-1 px-4 sm:px-6 pb-8 overflow-y-auto">
            {prefs.activeNav === 'board' ? (
              <CategoryBoardView items={items} onOpenItem={(it) => setEditingItemId(it.id)} />
            ) : prefs.activeNav === 'insights' ? (
              <InsightsView items={items} folders={folders} />
            ) : visibleItems.length === 0 ? (
              <div className="card-surface rounded-2xl p-10 text-center max-w-md mx-auto mt-8 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center mx-auto">
                  {prefs.activeNav === 'pinned' ? (
                    <Pin className="w-6 h-6" />
                  ) : (
                    <FolderInput className="w-6 h-6" />
                  )}
                </div>
                <h3 className="font-bold text-base">Nothing here yet</h3>
                <p className="text-xs text-secondary">
                  Type a note in Quick Capture above, drop any file onto the page, or pick a template to get started.
                </p>
              </div>
            ) : (
              <div
                className={
                  prefs.viewMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
                    : 'space-y-2.5'
                }
              >
                {visibleItems.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    folders={folders}
                    viewMode={prefs.viewMode}
                    selected={selectedIds.includes(item.id)}
                    onToggleSelect={toggleSelect}
                    onOpen={(it) => setEditingItemId(it.id)}
                    onToggleStar={(id) => {
                      const cur = items.find((i) => i.id === id);
                      if (cur) updateItem(id, { starred: !cur.starred });
                    }}
                    onTogglePin={(id) => {
                      const cur = items.find((i) => i.id === id);
                      if (cur) updateItem(id, { pinned: !cur.pinned });
                    }}
                    onDuplicate={duplicateItem}
                    onTrash={(id) => trashItems([id])}
                    onRestore={(id) => restoreItems([id])}
                    onPermanentDelete={(id) => permanentDeleteItems([id])}
                    onToggleChecklistLine={toggleChecklistLine}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Full-Screen Item Editor */}
      {editingItem && (
        <ItemEditorModal
          item={editingItem}
          folders={folders}
          onClose={() => setEditingItemId(null)}
          onUpdate={updateItem}
          onTrash={(id) => trashItems([id])}
          onShareItem={(it) => setShareTargetItem(it)}
          onToast={pushToast}
        />
      )}

      {/* Command Palette */}
      {showCommandPalette && (
        <CommandPaletteModal
          items={items}
          onClose={() => setShowCommandPalette(false)}
          onOpenItem={(it) => setEditingItemId(it.id)}
          onNewNote={handleNewNote}
          onNewCsv={handleNewCsv}
          onOpenSketchpad={() => setShowSketchpad(true)}
          onOpenTemplates={() => setShowTemplates(true)}
          onToggleTheme={() => updatePrefs({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}
          onAutoArrange={autoArrangeAll}
        />
      )}

      {/* Sketchpad */}
      {showSketchpad && (
        <SketchpadModal
          onClose={() => setShowSketchpad(false)}
          onSaveSketch={(title, dataUrl) => {
            createItem({
              title: `${title}.png`,
              content: '',
              type: 'image',
              category: 'Media & Images',
              mimeType: 'image/png',
              fileName: `${title}.png`,
              dataUrl,
              folderId: activeFolderId,
              tags: ['sketch'],
            });
            pushToast('Sketch saved to vault!', 'success');
          }}
        />
      )}

      {/* Templates */}
      {showTemplates && (
        <TemplatesModal
          onClose={() => setShowTemplates(false)}
          onUseTemplate={handleUseTemplate}
        />
      )}

      {/* Share Link */}
      {shareTargetItem !== undefined && (
        <ShareModal
          item={shareTargetItem}
          onClose={() => setShareTargetItem(undefined)}
          onToast={pushToast}
        />
      )}

      {/* Help Guide */}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}

      {/* Toasts */}
      <div className="fixed bottom-4 right-4 z-[60] space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="px-4 py-2.5 rounded-xl bg-sidebar border border-strong shadow-xl text-xs font-medium text-primary flex items-center gap-2"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                t.tone === 'success'
                  ? 'bg-emerald-400'
                  : t.tone === 'warning'
                    ? 'bg-amber-400'
                    : t.tone === 'error'
                      ? 'bg-rose-400'
                      : 'bg-cyan-400'
              }`}
            />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
