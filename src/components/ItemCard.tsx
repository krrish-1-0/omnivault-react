import {
  CheckSquare,
  Copy,
  Pin,
  RotateCcw,
  Square,
  Star,
  Trash2,
} from 'lucide-react';
import { getCategoryMeta } from '../constants/categories';
import type { VaultFolder, VaultItem, ViewMode } from '../types/vault';
import { parseCSV } from '../utils/exporters';
import { CategoryIcon } from './CategoryIcon';

interface ItemCardProps {
  item: VaultItem;
  folders: VaultFolder[];
  viewMode: ViewMode;
  selected: boolean;
  onToggleSelect: (id: string) => void;
  onOpen: (item: VaultItem) => void;
  onToggleStar: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDuplicate: (id: string) => void;
  onTrash: (id: string) => void;
  onRestore: (id: string) => void;
  onPermanentDelete: (id: string) => void;
  onToggleChecklistLine: (itemId: string, lineIndex: number) => void;
}

export function ItemCard({
  item,
  folders,
  viewMode,
  selected,
  onToggleSelect,
  onOpen,
  onToggleStar,
  onTogglePin,
  onDuplicate,
  onTrash,
  onRestore,
  onPermanentDelete,
  onToggleChecklistLine,
}: ItemCardProps) {
  const cat = getCategoryMeta(item.category);
  const folder = folders.find((f) => f.id === item.folderId);
  const lines = (item.content || '').split(/\r?\n/);

  const checklistLines = lines
    .map((line, index) => {
      const m = line.match(/^\s*[-*]\s*\[([ xX])\]\s*(.*)$/);
      if (!m) return null;
      return { index, checked: m[1].toLowerCase() === 'x', text: m[2] };
    })
    .filter((x): x is { index: number; checked: boolean; text: string } => x !== null);

  const csvRows = item.type === 'csv' ? parseCSV(item.content).slice(0, 4) : [];

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/omnivault-item', item.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  if (viewMode === 'list') {
    return (
      <div
        draggable={!item.trashed}
        onDragStart={handleDragStart}
        onClick={() => onOpen(item)}
        className={`card-surface rounded-xl px-4 py-3 flex items-center gap-3 cursor-pointer ${
          selected ? 'selected-card' : ''
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(item.id);
          }}
          className="text-muted hover:text-cyan-400 shrink-0"
          title="Select item"
        >
          {selected ? <CheckSquare className="w-4 h-4 text-cyan-400" /> : <Square className="w-4 h-4" />}
        </button>

        <div className={`w-8 h-8 rounded-lg ${cat.bg} flex items-center justify-center shrink-0`}>
          <CategoryIcon name={cat.iconName} className={`w-4 h-4 ${cat.color}`} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {item.pinned && <Pin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
            <span className="font-semibold text-sm truncate">{item.title}</span>
            {folder && (
              <span
                className="text-[10px] px-2 py-0.5 rounded-full bg-input border border-subtle text-secondary shrink-0"
                style={{ borderColor: `${folder.color}55` }}
              >
                {folder.name}
              </span>
            )}
          </div>
          <p className="text-xs text-muted truncate mt-0.5">
            {item.content?.replace(/\s+/g, ' ').slice(0, 120) || item.fileName || 'Binary file'}
          </p>
        </div>

        <span className={`hidden sm:inline-flex text-[11px] px-2.5 py-0.5 rounded-full ${cat.bg} ${cat.color} shrink-0`}>
          {cat.short}
        </span>

        <span className="hidden md:inline text-[11px] text-muted shrink-0">
          {new Date(item.updatedAt).toLocaleDateString()}
        </span>

        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
          {!item.trashed ? (
            <>
              <button
                type="button"
                onClick={() => onTogglePin(item.id)}
                title={item.pinned ? 'Unpin' : 'Pin to top'}
                className={`p-1.5 rounded-lg hover:bg-input ${
                  item.pinned ? 'text-cyan-400' : 'text-muted hover:text-primary'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleStar(item.id)}
                title={item.starred ? 'Unstar' : 'Star'}
                className={`p-1.5 rounded-lg hover:bg-input ${
                  item.starred ? 'text-amber-400' : 'text-muted hover:text-primary'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${item.starred ? 'fill-amber-400' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onTrash(item.id)}
                title="Move to Trash"
                className="p-1.5 rounded-lg hover:bg-input text-muted hover:text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRestore(item.id)}
                title="Restore"
                className="p-1.5 rounded-lg hover:bg-input text-emerald-400"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onPermanentDelete(item.id)}
                title="Delete Forever"
                className="p-1.5 rounded-lg hover:bg-input text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <article
      draggable={!item.trashed}
      onDragStart={handleDragStart}
      onClick={() => onOpen(item)}
      className={`card-surface rounded-2xl overflow-hidden flex flex-col cursor-pointer relative group ${
        selected ? 'selected-card' : ''
      }`}
    >
      {/* Top Category Stripe */}
      <div className={`h-1.5 w-full ${cat.stripe}`} />

      <div className="p-4 flex-1 flex flex-col gap-2.5">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(item.id);
              }}
              className="text-muted hover:text-cyan-400 shrink-0"
              title="Select item"
            >
              {selected ? (
                <CheckSquare className="w-4 h-4 text-cyan-400" />
              ) : (
                <Square className="w-4 h-4 opacity-50 group-hover:opacity-100" />
              )}
            </button>
            <span className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full ${cat.bg} ${cat.color} font-medium truncate`}>
              <CategoryIcon name={cat.iconName} className="w-3 h-3 shrink-0" />
              <span className="truncate">{cat.short}</span>
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            {!item.trashed && (
              <>
                <button
                  type="button"
                  onClick={() => onTogglePin(item.id)}
                  title={item.pinned ? 'Unpin' : 'Pin to top'}
                  className={`p-1 rounded-lg hover:bg-input transition ${
                    item.pinned ? 'text-cyan-400' : 'text-muted opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleStar(item.id)}
                  title={item.starred ? 'Unstar' : 'Star'}
                  className={`p-1 rounded-lg hover:bg-input transition ${
                    item.starred ? 'text-amber-400' : 'text-muted opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${item.starred ? 'fill-amber-400' : ''}`} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Title */}
        <h3 className="font-bold text-sm text-primary line-clamp-2 leading-snug">{item.title}</h3>

        {/* Body Preview */}
        {item.type === 'image' && item.dataUrl ? (
          <div className="rounded-xl overflow-hidden bg-input border border-subtle h-32 flex items-center justify-center">
            <img src={item.dataUrl} alt={item.title} className="w-full h-full object-cover" />
          </div>
        ) : item.type === 'csv' && csvRows.length > 0 ? (
          <div className="rounded-xl overflow-hidden border border-subtle bg-input text-[11px]">
            <table className="w-full text-left border-collapse">
              <tbody>
                {csvRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={rIdx === 0 ? 'bg-card font-semibold text-primary' : 'border-t border-subtle text-secondary'}
                  >
                    {row.slice(0, 3).map((cell, cIdx) => (
                      <td key={cIdx} className="px-2 py-1 truncate max-w-[90px]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : checklistLines.length > 0 ? (
          <div className="space-y-1.5 text-xs" onClick={(e) => e.stopPropagation()}>
            {checklistLines.slice(0, 4).map((cl) => (
              <label
                key={cl.index}
                className="flex items-start gap-2 cursor-pointer text-secondary hover:text-primary"
              >
                <input
                  type="checkbox"
                  checked={cl.checked}
                  onChange={() => onToggleChecklistLine(item.id, cl.index)}
                  className="mt-0.5 accent-cyan-400 rounded"
                />
                <span className={cl.checked ? 'line-through text-muted' : ''}>{cl.text}</span>
              </label>
            ))}
            {checklistLines.length > 4 && (
              <div className="text-[11px] text-muted">+{checklistLines.length - 4} more tasks</div>
            )}
          </div>
        ) : (
          <p className="text-xs text-secondary line-clamp-4 whitespace-pre-line leading-relaxed">
            {item.content || item.fileName || 'Binary file stored safely in OmniVault.'}
          </p>
        )}

        {/* Tags & Folder */}
        {(item.tags.length > 0 || folder) && (
          <div className="flex flex-wrap items-center gap-1 mt-auto pt-1">
            {folder && (
              <span
                className="text-[10px] px-2 py-0.5 rounded-full bg-input border text-secondary"
                style={{ borderColor: `${folder.color}55` }}
              >
                {folder.name}
              </span>
            )}
            {item.tags.slice(0, 3).map((t) => (
              <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-input text-muted">
                #{t}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div
        className="px-4 py-2 border-t border-subtle bg-input/40 flex items-center justify-between text-[11px] text-muted"
        onClick={(e) => e.stopPropagation()}
      >
        <span>{new Date(item.updatedAt).toLocaleDateString()}</span>
        <div className="flex items-center gap-1">
          {!item.trashed ? (
            <>
              <button
                type="button"
                onClick={() => onDuplicate(item.id)}
                title="Duplicate item"
                className="p-1 rounded hover:bg-card hover:text-primary transition"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onTrash(item.id)}
                title="Move to Trash"
                className="p-1 rounded hover:bg-card hover:text-rose-400 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRestore(item.id)}
                title="Restore from Trash"
                className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 font-medium flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Restore
              </button>
              <button
                type="button"
                onClick={() => onPermanentDelete(item.id)}
                title="Delete permanently"
                className="p-1 rounded text-rose-400 hover:bg-rose-500/15"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
