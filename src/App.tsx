import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckSquare,
  FileText,
  FolderOpen,
  RotateCcw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { sortFoldersByPriority, useWorkspace } from './hooks/useWorkspace';
import type { SortBy, TemplateDef, VaultItem } from './types/vault';
import { exportItemsAsZIP, exportWorkspaceBackupJSON } from './utils/exporters';
import { InsightsView } from './components/BoardAndInsights';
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
import { DriveFolderView } from './components/DriveFolderView';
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
    createFolder,
    renameFolder,
    updateFolderStyle,
    arrangeUnfiledIntoFolders,
    deleteFolder,
    importFiles,
    importBackupJSON,
  } = useWorkspace();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [homeFoldersOnly, setHomeFoldersOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showSketchpad, setShowSketchpad] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [shareTargetItem, setShareTargetItem] = useState<VaultItem | null | undefined>(undefined);
  const [globalDragOver, setGlobalDragOver] = useState(false);

  // Global Ctrl/Cmd+K, Ctrl+\ (sidebar toggle) & Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        setSidebarCollapsed((v) => !v);
      } else if (e.key === 'Escape' && !editingItemId) {
        setShowCommandPalette(false);
        setShowSketchpad(false);
        setShowTemplates(false);
        setShowHelp(false);
        setShareTargetItem(undefined);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingItemId]);

  const items = state?.items || [];
  const folders = state?.folders || [];
  const rawPrefs = state?.prefs || {
    theme: 'dark' as const,
    viewMode: 'grid' as const,
    sortBy: 'updated' as const,
    activeNav: 'all' as const,
  };
  const prefs =
    rawPrefs.activeNav === 'board' || rawPrefs.activeNav.startsWith('category:')
      ? { ...rawPrefs, activeNav: 'all' as const }
      : rawPrefs;

  const editingItem = useMemo(
    () => items.find((i) => i.id === editingItemId) || null,
    [items, editingItemId]
  );

  const visibleItems = useMemo(() => {
    const nav = prefs.activeNav;
    let list = items.filter((item) => {
      if (nav === 'trash') return item.trashed;
      if (item.trashed) return false;
      if (nav === 'starred' && !item.starred) return false;
      if (nav === 'pinned' && !item.pinned) return false;
      if (nav.startsWith('folder:')) {
        const targetId = nav.slice(7);
        if (searchQuery.trim()) {
          const allowed = new Set<string>([targetId]);
          let added = true;
          while (added) {
            added = false;
            for (const f of folders) {
              if (f.parentId && allowed.has(f.parentId) && !allowed.has(f.id)) {
                allowed.add(f.id);
                added = true;
              }
            }
          }
          if (!item.folderId || !allowed.has(item.folderId)) return false;
        } else if (item.folderId !== targetId) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hit =
          item.title.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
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
  }, [items, folders, prefs.activeNav, prefs.sortBy, searchQuery]);

  const activeFolderId = prefs.activeNav.startsWith('folder:')
    ? prefs.activeNav.slice(7)
    : null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleClickTag = (tag: string) => {
    setSearchQuery(tag);
    if (prefs.activeNav === 'insights') {
      updatePrefs({ activeNav: 'all' });
    }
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

  const handleNewChecklist = () => {
    const item = createItem({
      title: 'New Checklist',
      content: '- [ ] First task\n- [ ] Second task\n- [ ] Third task',
      type: 'note',
      category: 'Tasks & Plans',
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
    pushToast(`Created from "${tpl.name}"`, 'success');
  };

  const isHomeFoldersOnlyView =
    prefs.activeNav === 'all' && homeFoldersOnly && !searchQuery.trim();

  const sortedRootFolders = useMemo(() => {
    const idSet = new Set(folders.map((f) => f.id));
    return sortFoldersByPriority(folders.filter((f) => !f.parentId || !idSet.has(f.parentId)));
  }, [folders]);

  const rootFolderCount = sortedRootFolders.length;

  const activeItemsCount = useMemo(
    () => items.filter((i) => !i.trashed).length,
    [items]
  );

  const countItemsInFolderTree = (folderId: string) => {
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
    return items.filter((i) => !i.trashed && i.folderId && set.has(i.folderId)).length;
  };

  const unfiledItems = useMemo(() => {
    const idSet = new Set(folders.map((f) => f.id));
    return items
      .filter((i) => !i.trashed && (!i.folderId || !idSet.has(i.folderId)))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [items, folders]);

  const hasSubfoldersInActiveFolder = useMemo(
    () => (activeFolderId ? folders.some((f) => f.parentId === activeFolderId) : false),
    [folders, activeFolderId]
  );

  const viewTitle = (() => {
    const nav = prefs.activeNav;
    if (nav === 'all') return homeFoldersOnly ? 'My Drive' : 'All Items';
    if (nav === 'pinned') return 'Pinned';
    if (nav === 'starred') return 'Starred';
    if (nav === 'insights') return 'Insights';
    if (nav === 'trash') return 'Trash';
    if (nav.startsWith('folder:')) {
      const chain: string[] = []; let cur = folders.find((f) => f.id === nav.slice(7)); let guard = 0; while (cur && guard < 10) { chain.unshift(cur.name); cur = cur.parentId ? folders.find((f) => f.id === cur?.parentId) : undefined; guard++; } return chain.join(' / ') || 'Folder';
    }
    return 'OmniVault';
  })();

  const isCollectionView = prefs.activeNav !== 'insights';
  const isTrashView = prefs.activeNav === 'trash';

  const shouldSplitPinned =
    prefs.activeNav === 'all' &&
    !searchQuery.trim() &&
    visibleItems.some((i) => i.pinned) &&
    visibleItems.some((i) => !i.pinned);

  const pinnedGroup = shouldSplitPinned ? visibleItems.filter((i) => i.pinned) : [];
  const otherGroup = shouldSplitPinned ? visibleItems.filter((i) => !i.pinned) : visibleItems;

  const renderItemCard = (item: VaultItem) => (
    <ItemCard
      key={item.id}
      item={item}
      folders={folders}
      viewMode={prefs.viewMode}
      selected={selectedIds.includes(item.id)}
      selectionMode={selectedIds.length > 0}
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
      onCopyItem={(it) => {
        const shortTitle = it.title.length > 34 ? `${it.title.slice(0, 34)}…` : it.title;
        pushToast(`Copied "${shortTitle}"`, 'success');
      }}
      onDuplicate={duplicateItem}
      onTrash={(id) => trashItems([id])}
      onRestore={(id) => restoreItems([id])}
      onPermanentDelete={(id) => permanentDeleteItems([id])}
      onToggleChecklistLine={toggleChecklistLine}
      onClickTag={handleClickTag}
    />
  );

  const layoutClass =
    prefs.viewMode === 'grid'
      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5'
      : 'space-y-2';

  if (!state) {
    return (
      <div className="min-h-[100dvh] bg-app text-muted flex items-center justify-center text-sm">
        Loading OmniVault…
      </div>
    );
  }

  return (
    <div
      className="h-[100dvh] flex bg-app text-primary overflow-hidden"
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
      {/* File Drop Overlay */}
      {globalDragOver && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="border-2 border-dashed border-[var(--accent)] rounded-3xl p-10 max-w-md w-full text-center bg-elevated shadow-modal">
            <div className="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] text-accent flex items-center justify-center mx-auto mb-4">
              <UploadCloud className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-semibold text-primary mb-1.5">Drop files to save</h2>
            <p className="text-[13px] text-secondary">
              Notes, CSVs, PDFs, images, and code are sorted automatically.
            </p>
          </div>
        </div>
      )}

      {/* Full-Height Left Sidebar */}
      <Sidebar
        open={mobileMenuOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setMobileMenuOpen(false)}
        syncStatus={syncStatus}
        theme={prefs.theme}
        onToggleTheme={() => updatePrefs({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}
        activeNav={prefs.activeNav}
        onSelectNav={(activeNav) => {
          updatePrefs({ activeNav });
          setSelectedIds([]);
        }}
        items={items}
        folders={folders}
        onCreateFolder={(name, parentId) => createFolder(name, undefined, parentId)}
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
          pushToast('Downloaded JSON backup', 'success');
        }}
        onImportBackupJson={importBackupJSON}
        onOpenSyncModal={() => setShareTargetItem(null)}
        onOpenHelp={() => setShowHelp(true)}
      />

      {/* Right Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-[100dvh]">
        <HeaderBar
          viewTitle={viewTitle}
          itemCount={
            isHomeFoldersOnlyView
              ? rootFolderCount
              : isCollectionView
                ? visibleItems.length
                : undefined
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          viewMode={prefs.viewMode}
          onViewModeChange={(viewMode) => updatePrefs({ viewMode })}
          showViewToggle={isCollectionView}
          onOpenCommandPalette={() => setShowCommandPalette(true)}
          onNewNote={handleNewNote}
          onNewChecklist={handleNewChecklist}
          onNewCsv={handleNewCsv}
          onOpenSketchpad={() => setShowSketchpad(true)}
          onOpenTemplates={() => setShowTemplates(true)}
          onUploadFiles={(files) => importFiles(files, activeFolderId)}
          onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapsed={() => setSidebarCollapsed((v) => !v)}
        />

        <main className="flex-1 overflow-y-auto bg-app-ambient px-4 sm:px-6 lg:px-8 py-5">
          <div className="max-w-[1360px] mx-auto space-y-5 pb-20">
            {/* Quick Capture (hidden on Home Folders-Only / Trash / Board / Insights) */}
            {isCollectionView && !isTrashView && !isHomeFoldersOnlyView && (
              <QuickCapture
                onQuickSave={(text) => {
                  createItem({ content: text, folderId: activeFolderId });
                  pushToast('Saved to Drive', 'success');
                }}
                onOpenSketchpad={() => setShowSketchpad(true)}
                onOpenTemplates={() => setShowTemplates(true)}
                onUploadFiles={(files) => importFiles(files, activeFolderId)}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onToast={pushToast}
              />
            )}

            {/* Google Drive-style Folder Home & Breadcrumbs */}
            {(prefs.activeNav === 'all' || prefs.activeNav.startsWith('folder:')) && (
              <DriveFolderView
                activeNav={prefs.activeNav}
                activeFolderId={activeFolderId}
                folders={folders}
                items={items}
                unfiledCount={unfiledItems.length}
                homeFoldersOnly={homeFoldersOnly}
                onToggleHomeFoldersOnly={setHomeFoldersOnly}
                onSelectNav={(nav) => updatePrefs({ activeNav: nav })}
                onCreateFolder={(name, color, parentId, icon) =>
                  createFolder(name, color, parentId, icon)
                }
                onRenameFolder={renameFolder}
                onUpdateFolderStyle={updateFolderStyle}
                onArrangeUnfiled={arrangeUnfiledIntoFolders}
                onDeleteFolder={deleteFolder}
                onDropItemToFolder={(itemId, folderId) => moveItemsToFolder([itemId], folderId)}
              />
            )}

            {/* Folder Quick-Filter Pills for instant 1-click switching */}
            {!isHomeFoldersOnlyView &&
              (prefs.activeNav === 'all' || prefs.activeNav.startsWith('folder:')) &&
              sortedRootFolders.length > 0 && (
                <div
                  className="flex items-center gap-2 overflow-x-auto pb-1 -mb-2"
                  role="tablist"
                  aria-label="Filter by folder"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={prefs.activeNav === 'all'}
                    onClick={() => {
                      updatePrefs({ activeNav: 'all' });
                      setSelectedIds([]);
                    }}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] font-medium border transition ${
                      prefs.activeNav === 'all'
                        ? 'bg-[var(--accent-soft)] text-primary border-[var(--accent-border)]'
                        : 'bg-surface text-secondary border-subtle hover:border-default hover:text-primary'
                    }`}
                  >
                    <span>All</span>
                    <span className="text-[11px] opacity-75 tabular-nums">{activeItemsCount}</span>
                  </button>

                  {sortedRootFolders.map((folder) => {
                    const isSelected = prefs.activeNav === `folder:${folder.id}`;
                    const count = countItemsInFolderTree(folder.id);
                    return (
                      <button
                        key={folder.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => {
                          updatePrefs({ activeNav: `folder:${folder.id}` });
                          setSelectedIds([]);
                        }}
                        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] font-medium border transition ${
                          isSelected
                            ? 'bg-[var(--accent-soft)] text-primary border-[var(--accent-border)]'
                            : 'bg-surface text-secondary border-subtle hover:border-default hover:text-primary'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: folder.color }}
                        />
                        <span>{folder.name}</span>
                        <span className="text-[11px] opacity-75 tabular-nums">{count}</span>
                      </button>
                    );
                  })}
                </div>
              )}

            {/* Clean Toolbar: Item Count + Select / Sort */}
            {isCollectionView && !isHomeFoldersOnlyView && (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 py-0.5 max-w-full">
                  {isTrashView ? (
                    <span className="text-[13px] text-muted">
                      Items in trash can be restored or permanently deleted.
                    </span>
                  ) : (
                    <span className="text-[13px] text-muted">
                      {searchQuery
                        ? `Filtered by "${searchQuery}"`
                        : `${visibleItems.length} ${visibleItems.length === 1 ? 'file' : 'files'}`}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  {isTrashView && visibleItems.length > 0 && (
                    <button
                      type="button"
                      onClick={emptyTrash}
                      className="px-3 py-1.5 rounded-lg bg-rose-500/12 text-rose-400 text-[12.5px] font-medium hover:bg-rose-500/20 transition"
                    >
                      Empty trash
                    </button>
                  )}

                  {visibleItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedIds(
                          selectedIds.length === visibleItems.length
                            ? []
                            : visibleItems.map((i) => i.id)
                        )
                      }
                      className={`btn-ghost px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium flex items-center gap-1.5 ${
                        selectedIds.length > 0 ? 'is-active' : ''
                      }`}
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">
                        {selectedIds.length === visibleItems.length ? 'Clear' : 'Select'}
                      </span>
                    </button>
                  )}

                  <select
                    value={prefs.sortBy}
                    onChange={(e) => updatePrefs({ sortBy: e.target.value as SortBy })}
                    aria-label="Sort items"
                    className="field-input rounded-lg px-2.5 py-1.5 text-[12.5px] text-secondary cursor-pointer"
                  >
                    <option value="updated" className="bg-surface text-primary">
                      Recently edited
                    </option>
                    <option value="created" className="bg-surface text-primary">
                      Newest first
                    </option>
                    <option value="title" className="bg-surface text-primary">
                      Title A–Z
                    </option>
                    <option value="size" className="bg-surface text-primary">
                      Largest size
                    </option>
                  </select>
                </div>
              </div>
            )}

            {/* Active Search Reset Pill */}
            {isCollectionView && searchQuery.trim() && (
              <div className="flex items-center gap-2 text-[12.5px] text-muted">
                <span>
                  Showing results for <strong className="text-primary">&ldquo;{searchQuery}&rdquo;</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-accent hover:underline"
                >
                  Clear
                </button>
              </div>
            )}

            {/* View Body */}
            {isHomeFoldersOnlyView ? null : prefs.activeNav === 'insights' ? (
              <InsightsView
                items={items}
                folders={folders}
                onSelectFolder={(folderId) => {
                  if (folderId) {
                    updatePrefs({ activeNav: `folder:${folderId}` });
                  } else {
                    setHomeFoldersOnly(false);
                    updatePrefs({ activeNav: 'all' });
                  }
                }}
                onClickTag={handleClickTag}
                onOpenSyncModal={() => setShareTargetItem(null)}
              />
            ) : visibleItems.length === 0 ? (
              hasSubfoldersInActiveFolder && !searchQuery.trim() ? null : (
              <div className="py-16 px-4 text-center max-w-sm mx-auto space-y-3 animate-fade-up">
                <div className="w-12 h-12 rounded-2xl bg-muted-fill text-muted flex items-center justify-center mx-auto">
                  {isTrashView ? (
                    <Trash2 className="w-5 h-5" />
                  ) : (
                    <FolderOpen className="w-5 h-5" />
                  )}
                </div>
                <h2 className="text-[16px] font-semibold text-primary">
                  {searchQuery
                    ? 'No matching items'
                    : isTrashView
                      ? 'Trash is empty'
                      : 'Nothing here yet'}
                </h2>
                <p className="text-[13px] text-muted leading-relaxed">
                  {searchQuery
                    ? 'Try a different search word or clear your active filters.'
                    : isTrashView
                      ? 'Deleted items will appear here so you can restore them anytime.'
                      : 'Write a quick note above, drop any file onto this window, or start from a template.'}
                </p>
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                                }}
                    className="btn-secondary px-4 py-2 rounded-lg text-[13px] mt-1"
                  >
                    Clear filters
                  </button>
                ) : (
                  !isTrashView && (
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleNewNote}
                        className="btn-primary px-3.5 py-2 rounded-lg text-[13px] flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" /> New note
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowTemplates(true)}
                        className="btn-secondary px-3.5 py-2 rounded-lg text-[13px]"
                      >
                        Templates
                      </button>
                    </div>
                  )
                )}
              </div>
              )
            ) : (
              <div className="space-y-6 animate-fade-up">
                {shouldSplitPinned && (
                  <section className="space-y-2.5">
                    <div className="section-label px-0.5">Pinned</div>
                    <div className={layoutClass}>{pinnedGroup.map(renderItemCard)}</div>
                  </section>
                )}

                <section className="space-y-2.5">
                  {shouldSplitPinned && (
                    <div className="section-label px-0.5">Recent</div>
                  )}
                  <div className={layoutClass}>{otherGroup.map(renderItemCard)}</div>
                </section>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Floating Bottom Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 bg-elevated border border-default shadow-modal rounded-2xl px-3.5 py-2 animate-scale-in max-w-[94vw]">
          <span className="text-[13px] font-semibold text-primary tabular-nums whitespace-nowrap pr-1">
            {selectedIds.length} selected
          </span>

          <span className="h-4 w-px bg-[var(--border-subtle)]" />

          <button
            type="button"
            onClick={() => {
              const sel = items.filter((i) => selectedIds.includes(i.id));
              exportItemsAsZIP(sel, folders, 'OmniVault-Selection');
              pushToast(`Exported ${sel.length} items as ZIP`, 'success');
            }}
            className="btn-ghost px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <Archive className="w-3.5 h-3.5" /> ZIP
          </button>

          {folders.length > 0 && !isTrashView && (
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  moveItemsToFolder(selectedIds, e.target.value === 'none' ? null : e.target.value);
                  setSelectedIds([]);
                }
              }}
              className="field-input rounded-lg px-2 py-1.5 text-[12.5px] text-secondary cursor-pointer"
            >
              <option value="" disabled className="bg-surface">
                Move to…
              </option>
              <option value="none" className="bg-surface">
                Unfiled
              </option>
              {folders.map((f) => (
                <option key={f.id} value={f.id} className="bg-surface">
                  {f.name}
                </option>
              ))}
            </select>
          )}

          {isTrashView ? (
            <button
              type="button"
              onClick={() => {
                restoreItems(selectedIds);
                setSelectedIds([]);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-500 text-[12.5px] font-medium flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restore
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                trashItems(selectedIds);
                setSelectedIds([]);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-400 text-[12.5px] font-medium flex items-center gap-1.5 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" /> Trash
            </button>
          )}

          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="btn-ghost p-1.5 rounded-lg"
            title="Clear selection"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Item Editor */}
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
          theme={prefs.theme}
          onClose={() => setShowCommandPalette(false)}
          onOpenItem={(it) => setEditingItemId(it.id)}
          onNewNote={handleNewNote}
          onNewCsv={handleNewCsv}
          onOpenSketchpad={() => setShowSketchpad(true)}
          onOpenTemplates={() => setShowTemplates(true)}
          onToggleTheme={() => updatePrefs({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}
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
            pushToast('Sketch saved', 'success');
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

      {/* Share & Sync */}
      {shareTargetItem !== undefined && (
        <ShareModal
          item={shareTargetItem}
          onClose={() => setShareTargetItem(undefined)}
          onToast={pushToast}
        />
      )}

      {/* Help */}
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}

      {/* Minimal Toasts */}
      <div className="fixed bottom-5 right-5 z-[60] space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="px-3.5 py-2.5 rounded-xl bg-elevated border border-default shadow-popover text-[13px] font-medium text-primary flex items-center gap-2 animate-fade-up"
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor:
                  t.tone === 'success'
                    ? 'var(--success)'
                    : t.tone === 'warning'
                      ? 'var(--warning)'
                      : t.tone === 'error'
                        ? 'var(--danger)'
                        : 'var(--accent)',
              }}
            />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
