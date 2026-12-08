import { CATEGORIES } from '../constants/categories';
import type { VaultFolder, VaultItem } from '../types/vault';
import { CategoryIcon } from './CategoryIcon';

interface CategoryBoardProps {
  items: VaultItem[];
  onOpenItem: (item: VaultItem) => void;
}

export function CategoryBoardView({ items, onOpenItem }: CategoryBoardProps) {
  const activeItems = items.filter((i) => !i.trashed);

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {CATEGORIES.map((cat) => {
        const colItems = activeItems.filter((i) => i.category === cat.id);
        return (
          <div
            key={cat.id}
            className="w-72 shrink-0 rounded-2xl bg-sidebar border border-subtle flex flex-col max-h-[72vh]"
          >
            <div className="p-3.5 border-b border-subtle flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CategoryIcon name={cat.iconName} className={`w-4 h-4 ${cat.color}`} />
                <span className="font-semibold text-sm">{cat.short}</span>
              </div>
              <span className="text-xs px-2 py-0.5 rounded-full bg-input text-muted">
                {colItems.length}
              </span>
            </div>
            <div className="p-2.5 space-y-2 overflow-y-auto flex-1">
              {colItems.length === 0 ? (
                <div className="text-xs text-muted text-center py-6">No items</div>
              ) : (
                colItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="w-full text-left card-surface rounded-xl p-3 space-y-1"
                  >
                    <div className="font-semibold text-xs text-primary truncate">{item.title}</div>
                    <div className="text-[11px] text-muted line-clamp-2">
                      {item.content || item.fileName || 'Binary file'}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface InsightsViewProps {
  items: VaultItem[];
  folders: VaultFolder[];
}

export function InsightsView({ items, folders }: InsightsViewProps) {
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

  const tagCounts: Record<string, number> = {};
  for (const it of active) {
    for (const t of it.tags) {
      tagCounts[t] = (tagCounts[t] || 0) + 1;
    }
  }
  const topTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 12);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface rounded-2xl p-4">
          <div className="text-xs text-muted">Active Items</div>
          <div className="text-2xl font-bold mt-1 text-cyan-400">{active.length}</div>
          <div className="text-[11px] text-secondary mt-1">{trashed.length} in Trash</div>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <div className="text-xs text-muted">Total Words</div>
          <div className="text-2xl font-bold mt-1 text-indigo-400">{totalWords.toLocaleString()}</div>
          <div className="text-[11px] text-secondary mt-1">Auto-saved in IndexedDB</div>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <div className="text-xs text-muted">Folders</div>
          <div className="text-2xl font-bold mt-1 text-emerald-400">{folders.length}</div>
          <div className="text-[11px] text-secondary mt-1">Drag cards to organize</div>
        </div>
        <div className="card-surface rounded-2xl p-4">
          <div className="text-xs text-muted">Checklist Tasks</div>
          <div className="text-2xl font-bold mt-1 text-amber-400">
            {checklistStats.done}/{checklistStats.done + checklistStats.todo}
          </div>
          <div className="text-[11px] text-secondary mt-1">Completed tasks</div>
        </div>
      </div>

      {/* Category Distribution */}
      <div className="card-surface rounded-2xl p-5 space-y-4">
        <h3 className="font-bold text-sm">Category Distribution</h3>
        <div className="space-y-3">
          {CATEGORIES.map((cat) => {
            const count = active.filter((i) => i.category === cat.id).length;
            const pct = active.length ? Math.round((count / active.length) * 100) : 0;
            return (
              <div key={cat.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium">
                    <CategoryIcon name={cat.iconName} className={`w-3.5 h-3.5 ${cat.color}`} />
                    {cat.id}
                  </span>
                  <span className="text-muted">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-input overflow-hidden">
                  <div className={`h-full rounded-full ${cat.bar}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Tags */}
      {topTags.length > 0 && (
        <div className="card-surface rounded-2xl p-5 space-y-3">
          <h3 className="font-bold text-sm">Top Tags</h3>
          <div className="flex flex-wrap gap-2">
            {topTags.map(([tag, count]) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full bg-input border border-subtle text-xs text-secondary"
              >
                #{tag} <span className="text-cyan-400 font-semibold ml-1">{count}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
