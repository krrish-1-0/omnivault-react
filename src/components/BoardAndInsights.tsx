import { useState } from 'react';
import { CheckSquare, Cloud, FileText, Folder, Hash } from 'lucide-react';
import { CATEGORIES } from '../constants/categories';
import type { CategoryId, VaultFolder, VaultItem } from '../types/vault';
import { formatRelativeTime, stripMarkdownPreview } from '../utils/format';
import { getVaultKey } from '../utils/storage';

interface CategoryBoardProps {
  items: VaultItem[];
  onOpenItem: (item: VaultItem) => void;
  onMoveToCategory: (itemId: string, category: CategoryId) => void;
}

export function CategoryBoardView({
  items,
  onOpenItem,
  onMoveToCategory,
}: CategoryBoardProps) {
  const [dragOverCat, setDragOverCat] = useState<CategoryId | null>(null);
  const activeItems = items.filter((i) => !i.trashed);

  return (
    <div className="space-y-3 animate-fade-up">
      <p className="text-[13px] text-muted">
        Drag any card across columns to recategorize it instantly.
      </p>

      <div className="flex gap-3.5 overflow-x-auto pb-4 items-start">
        {CATEGORIES.map((cat) => {
          const colItems = activeItems.filter((i) => i.category === cat.id);
          const isOver = dragOverCat === cat.id;

          return (
            <div
              key={cat.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCat(cat.id);
              }}
              onDragLeave={() => setDragOverCat(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCat(null);
                const itemId = e.dataTransfer.getData('text/omnivault-board');
                if (itemId) onMoveToCategory(itemId, cat.id);
              }}
              className={`w-[272px] shrink-0 rounded-2xl bg-sidebar border transition flex flex-col max-h-[calc(100dvh-180px)] ${
                isOver
                  ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]'
                  : 'border-subtle'
              }`}
            >
              <div className="px-3.5 py-3 border-b border-subtle flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cat.dot }}
                  />
                  <span className="font-semibold text-[13.5px] text-primary truncate">
                    {cat.short}
                  </span>
                </div>
                <span className="text-[11.5px] text-muted tabular-nums font-medium">
                  {colItems.length}
                </span>
              </div>

              <div className="p-2.5 space-y-2 overflow-y-auto flex-1">
                {colItems.length === 0 ? (
                  <div className="text-[12px] text-muted text-center py-8 border border-dashed border-subtle rounded-xl">
                    Drop items here
                  </div>
                ) : (
                  colItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/omnivault-board', item.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => onOpenItem(item)}
                      className="w-full text-left vault-card p-3 space-y-1.5 cursor-pointer"
                    >
                      <div className="font-semibold text-[13px] text-primary line-clamp-2 leading-snug">
                        {item.title}
                      </div>
                      <div className="text-[12px] text-muted line-clamp-2 leading-relaxed">
                        {stripMarkdownPreview(item.content) || item.fileName || 'Stored file'}
                      </div>
                      <div className="text-[11px] text-muted pt-0.5 tabular-nums">
                        {formatRelativeTime(item.updatedAt)}
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface InsightsViewProps {
  items: VaultItem[];
  folders: VaultFolder[];
  onSelectFolder: (folderId: string | null) => void;
  onClickTag: (tag: string) => void;
  onOpenSyncModal: () => void;
}

export function InsightsView({
  items,
  folders,
  onSelectFolder,
  onClickTag,
  onOpenSyncModal,
}: InsightsViewProps) {
  const active = items.filter((i) => !i.trashed);
  const trashed = items.filter((i) => i.trashed);
  const totalWords = active.reduce(
    (acc, it) => acc + (it.content ? it.content.trim().split(/\s+/).filter(Boolean).length : 0),
    0
  );
  const checklistStats = active.reduce(
    (acc, it) => {
      const lines = (it.content || '').split(/\r?\n/);
      for (const l of lines) {
        if (/^\s*[-*]\s*\[[xX]\]/.test(l)) acc.done++;
        else if (/^\s*[-*]\s*\[ \]/.test(l)) acc.todo++;
      }
      return acc;
    },
    { done: 0, todo: 0 }
  );
  const totalTasks = checklistStats.done + checklistStats.todo;
  const taskPct = totalTasks ? Math.round((checklistStats.done / totalTasks) * 100) : 0;

  const tagCounts: Record<string, number> = {};
  for (const it of active) {
    for (const t of it.tags) {
      tagCounts[t] = (tagCounts[t] || 0) + 1;
    }
  }
  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16);

  const vaultKey = getVaultKey();

  return (
    <div className="space-y-5 max-w-5xl animate-fade-up">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="vault-card p-4 space-y-2">
          <div className="flex items-center justify-between text-[12px] text-muted">
            <span>Total Items</span>
            <FileText className="w-4 h-4" />
          </div>
          <div className="text-2xl font-semibold text-primary tabular-nums">{active.length}</div>
          <div className="text-[12px] text-muted tabular-nums">
            {trashed.length} in trash
          </div>
        </div>

        <div className="vault-card p-4 space-y-2">
          <div className="flex items-center justify-between text-[12px] text-muted">
            <span>Words Written</span>
            <Hash className="w-4 h-4" />
          </div>
          <div className="text-2xl font-semibold text-primary tabular-nums">
            {totalWords.toLocaleString()}
          </div>
          <div className="text-[12px] text-muted tabular-nums">
            ~{Math.max(1, Math.ceil(totalWords / 220))} min total read
          </div>
        </div>

        <div className="vault-card p-4 space-y-2">
          <div className="flex items-center justify-between text-[12px] text-muted">
            <span>Tasks Done</span>
            <CheckSquare className="w-4 h-4" />
          </div>
          <div className="text-2xl font-semibold text-primary tabular-nums">
            {checklistStats.done}
            <span className="text-base font-normal text-muted">/{totalTasks}</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted-fill overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${taskPct}%`, backgroundColor: 'var(--success)' }}
            />
          </div>
        </div>

        <div className="vault-card p-4 space-y-2">
          <div className="flex items-center justify-between text-[12px] text-muted">
            <span>Folders</span>
            <Folder className="w-4 h-4" />
          </div>
          <div className="text-2xl font-semibold text-primary tabular-nums">{folders.length}</div>
          <div className="text-[12px] text-muted">
            {Object.keys(tagCounts).length} unique tags
          </div>
        </div>
      </div>

      {/* Breakdown + Sync Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 vault-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-semibold text-primary">Items by Folder</h2>
            <span className="text-[12px] text-muted">Click any folder to open</span>
          </div>

          <div className="space-y-2.5">
            {folders.map((folder) => {
              const count = active.filter((i) => i.folderId === folder.id).length;
              const pct = active.length ? Math.round((count / active.length) * 100) : 0;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => onSelectFolder(folder.id)}
                  className="w-full text-left group space-y-1.5 rounded-lg p-1.5 -mx-1.5 hover:bg-muted-fill transition"
                >
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2 font-medium text-primary">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: folder.color }}
                      />
                      {folder.name}
                    </span>
                    <span className="text-muted tabular-nums text-[12px]">
                      {count} <span className="opacity-70">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted-fill overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: folder.color }}
                    />
                  </div>
                </button>
              );
            })}
            {(() => {
              const unfiledCount = active.filter((i) => !i.folderId).length;
              if (unfiledCount === 0 && folders.length > 0) return null;
              const pct = active.length ? Math.round((unfiledCount / active.length) * 100) : 0;
              return (
                <button
                  type="button"
                  onClick={() => onSelectFolder(null)}
                  className="w-full text-left group space-y-1.5 rounded-lg p-1.5 -mx-1.5 hover:bg-muted-fill transition"
                >
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2 font-medium text-secondary">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                      Unfiled
                    </span>
                    <span className="text-muted tabular-nums text-[12px]">
                      {unfiledCount} <span className="opacity-70">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted-fill overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300 bg-slate-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })()}
          </div>
        </div>

        <div className="space-y-4">
          {/* Cloud Sync Card */}
          <div className="vault-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-accent" />
              <h2 className="text-[14.5px] font-semibold text-primary">Storage & Sync</h2>
            </div>
            <p className="text-[12.5px] text-secondary leading-relaxed">
              Changes save immediately in your browser (IndexedDB) and sync automatically to your cloud vault.
            </p>
            <div className="text-[12px] px-3 py-2 rounded-lg bg-input border border-subtle flex items-center justify-between">
              <span className="text-muted">Vault ID</span>
              <span className="font-mono text-primary truncate max-w-[140px]">{vaultKey}</span>
            </div>
            <button
              type="button"
              onClick={onOpenSyncModal}
              className="btn-secondary w-full py-2 rounded-lg text-[13px]"
            >
              Manage sync link
            </button>
          </div>

          {/* Top Tags */}
          <div className="vault-card p-5 space-y-3">
            <h2 className="text-[14.5px] font-semibold text-primary">Top Tags</h2>
            {topTags.length === 0 ? (
              <p className="text-[12.5px] text-muted">Add tags inside any note to group topics here.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {topTags.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onClickTag(tag)}
                    className="px-2.5 py-1 rounded-full bg-input border border-subtle text-[12px] text-secondary hover:text-primary hover:border-default transition"
                  >
                    #{tag} <span className="text-muted tabular-nums ml-1">{count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
