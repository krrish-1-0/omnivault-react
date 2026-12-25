import {
  CheckSquare,
  Copy,
  ExternalLink,
  FileText,
  Pin,
  RotateCcw,
  Square,
  Star,
  Trash2,
} from 'lucide-react';
import { getCategoryMeta } from '../constants/categories';
import type { VaultFolder, VaultItem, ViewMode } from '../types/vault';
import { parseCSV } from '../utils/exporters';
import {
  extractChecklistLines,
  extractFirstUrl,
  formatFileSize,
  formatRelativeTime,
  getUrlHostname,
  stripMarkdownPreview,
} from '../utils/format';

interface ItemCardProps {
  item: VaultItem;
  folders: VaultFolder[];
  viewMode: ViewMode;
  selected: boolean;
  selectionMode: boolean;
  onToggleSelect: (id: string) => void;
  onOpen: (item: VaultItem) => void;
  onToggleStar: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDuplicate: (id: string) => void;
  onTrash: (id: string) => void;
  onRestore: (id: string) => void;
  onPermanentDelete: (id: string) => void;
  onToggleChecklistLine: (itemId: string, lineIndex: number) => void;
  onClickTag: (tag: string) => void;
}

export function ItemCard({
  item,
  folders,
  viewMode,
  selected,
  selectionMode,
  onToggleSelect,
  onOpen,
  onToggleStar,
  onTogglePin,
  onDuplicate,
  onTrash,
  onRestore,
  onPermanentDelete,
  onToggleChecklistLine,
  onClickTag,
}: ItemCardProps) {
  const cat = getCategoryMeta(item.category);
  const folder = folders.find((f) => f.id === item.folderId);
  const checklistLines = extractChecklistLines(item.content);
  const completedCount = checklistLines.filter((c) => c.checked).length;
  const csvRows = item.type === 'csv' ? parseCSV(item.content).slice(0, 4) : [];
  const firstUrl = item.type === 'link' ? extractFirstUrl(item.content) : null;
  const cleanPreview = stripMarkdownPreview(item.content);
  const fileSizeLabel = formatFileSize(item.fileSize);

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/omnivault-item', item.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  /* ------------------------------------------------------------------------
   * LIST ROW VIEW
   * ---------------------------------------------------------------------- */
  if (viewMode === 'list') {
    return (
      <div
        draggable={!item.trashed}
        onDragStart={handleDragStart}
        onClick={() => onOpen(item)}
        className={`group vault-card px-4 py-3 flex items-center gap-3.5 cursor-pointer ${
          selected ? 'is-selected' : ''
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(item.id);
          }}
          className={`shrink-0 transition ${
            selected || selectionMode
              ? 'opacity-100 text-accent'
              : 'opacity-40 group-hover:opacity-100 text-muted hover:text-primary'
          }`}
          title="Select"
        >
          {selected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
        </button>

        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: cat.dot }}
          title={cat.id}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            {item.pinned && <Pin className="w-3 h-3 text-accent shrink-0" />}
            <span className="font-semibold text-[14px] text-primary truncate">{item.title}</span>
            {folder && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-full bg-muted-fill text-secondary shrink-0">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: folder.color }}
                />
                {folder.name}
              </span>
            )}
          </div>
          <p className="text-[12.5px] text-muted truncate mt-0.5">
            {cleanPreview.replace(/\s+/g, ' ').slice(0, 140) ||
              item.fileName ||
              fileSizeLabel ||
              'Stored file'}
          </p>
        </div>

        <span className="hidden md:inline-block text-[12px] text-muted shrink-0 w-24 text-right">
          {cat.short}
        </span>

        <span className="hidden sm:inline-block text-[12px] text-muted tabular-nums shrink-0 w-20 text-right">
          {formatRelativeTime(item.updatedAt)}
        </span>

        <div
          className="flex items-center gap-0.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {!item.trashed ? (
            <>
              <button
                type="button"
                onClick={() => onTogglePin(item.id)}
                title={item.pinned ? 'Unpin' : 'Pin'}
                className={`p-1.5 rounded-lg hover:bg-muted-fill transition ${
                  item.pinned
                    ? 'text-accent'
                    : 'text-muted opacity-0 group-hover:opacity-100 hover:text-primary'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleStar(item.id)}
                title={item.starred ? 'Unstar' : 'Star'}
                className={`p-1.5 rounded-lg hover:bg-muted-fill transition ${
                  item.starred
                    ? 'text-amber-400'
                    : 'text-muted opacity-0 group-hover:opacity-100 hover:text-primary'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${item.starred ? 'fill-amber-400' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onTrash(item.id)}
                title="Move to trash"
                className="p-1.5 rounded-lg hover:bg-muted-fill text-muted opacity-0 group-hover:opacity-100 hover:text-rose-400 transition"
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
                className="px-2 py-1 rounded-lg bg-emerald-500/12 text-emerald-500 text-xs font-medium flex items-center gap-1 hover:bg-emerald-500/20"
              >
                <RotateCcw className="w-3 h-3" /> Restore
              </button>
              <button
                type="button"
                onClick={() => onPermanentDelete(item.id)}
                title="Delete forever"
                className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------------
   * GRID CARD VIEW
   * ---------------------------------------------------------------------- */
  return (
    <article
      draggable={!item.trashed}
      onDragStart={handleDragStart}
      onClick={() => onOpen(item)}
      className={`group vault-card p-4 flex flex-col gap-3 cursor-pointer h-full ${
        selected ? 'is-selected' : ''
      }`}
    >
      {/* Top Meta Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(item.id);
            }}
            className={`shrink-0 transition ${
              selected || selectionMode
                ? 'opacity-100 text-accent'
                : 'hidden group-hover:inline-flex text-muted hover:text-primary'
            }`}
            title="Select"
          >
            {selected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
          </button>

          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              selected || selectionMode ? '' : 'group-hover:hidden'
            }`}
            style={{ backgroundColor: cat.dot }}
          />
          <span className="text-[11.5px] font-medium text-muted truncate">{cat.short}</span>
        </div>

        <div
          className="flex items-center gap-0.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {!item.trashed && (
            <>
              <button
                type="button"
                onClick={() => onTogglePin(item.id)}
                title={item.pinned ? 'Unpin' : 'Pin'}
                className={`p-1 rounded-md hover:bg-muted-fill transition ${
                  item.pinned
                    ? 'text-accent'
                    : 'text-muted opacity-0 group-hover:opacity-100 hover:text-primary'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onToggleStar(item.id)}
                title={item.starred ? 'Unstar' : 'Star'}
                className={`p-1 rounded-md hover:bg-muted-fill transition ${
                  item.starred
                    ? 'text-amber-400'
                    : 'text-muted opacity-0 group-hover:opacity-100 hover:text-primary'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${item.starred ? 'fill-amber-400' : ''}`} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Title */}
      <h3 className="text-[15px] font-semibold text-primary leading-snug line-clamp-2 -mt-0.5">
        {item.title}
      </h3>

      {/* Body Preview */}
      <div className="flex-1 min-h-0">
        {item.type === 'image' && item.dataUrl ? (
          <div className="rounded-xl overflow-hidden bg-input border border-subtle aspect-[16/10]">
            <img src={item.dataUrl} alt={item.title} className="w-full h-full object-cover" />
          </div>
        ) : item.type === 'csv' && csvRows.length > 0 ? (
          <div className="rounded-xl overflow-hidden border border-subtle bg-input text-[11.5px]">
            <table className="w-full text-left border-collapse">
              <tbody>
                {csvRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={
                      rIdx === 0
                        ? 'bg-muted-fill font-semibold text-primary'
                        : 'border-t border-subtle text-secondary'
                    }
                  >
                    {row.slice(0, 3).map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-2.5 py-1.5 truncate max-w-[92px] tabular-nums"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : checklistLines.length > 0 ? (
          <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-1.5 text-[13px]">
              {checklistLines.slice(0, 4).map((cl) => (
                <label
                  key={cl.index}
                  className="flex items-start gap-2 cursor-pointer text-secondary hover:text-primary transition"
                >
                  <input
                    type="checkbox"
                    checked={cl.checked}
                    onChange={() => onToggleChecklistLine(item.id, cl.index)}
                    className="mt-1 accent-[var(--accent)] rounded shrink-0"
                  />
                  <span className={`leading-snug ${cl.checked ? 'line-through text-muted' : ''}`}>
                    {cl.text}
                  </span>
                </label>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-0.5">
              <div className="flex-1 h-1.5 rounded-full bg-muted-fill overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${Math.round((completedCount / checklistLines.length) * 100)}%`,
                    backgroundColor: completedCount === checklistLines.length ? 'var(--success)' : 'var(--accent)',
                  }}
                />
              </div>
              <span className="text-[11px] text-muted tabular-nums shrink-0">
                {completedCount}/{checklistLines.length}
              </span>
            </div>
          </div>
        ) : firstUrl ? (
          <div className="space-y-2">
            <a
              href={firstUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-input border border-subtle text-[12px] text-accent hover:border-[var(--accent-border)] transition max-w-full"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{getUrlHostname(firstUrl)}</span>
            </a>
            {cleanPreview && cleanPreview !== firstUrl && (
              <p className="text-[13px] text-secondary line-clamp-3 leading-relaxed">
                {cleanPreview}
              </p>
            )}
          </div>
        ) : item.type === 'code' ? (
          <pre className="rounded-xl bg-input border border-subtle p-2.5 text-[11.5px] font-mono text-secondary overflow-hidden line-clamp-4 whitespace-pre-wrap leading-relaxed">
            {item.content.slice(0, 260)}
          </pre>
        ) : item.type === 'pdf' || (item.type === 'file' && !item.content) ? (
          <div className="rounded-xl bg-input border border-subtle p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-muted-fill flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-muted" />
            </div>
            <div className="min-w-0">
              <div className="text-[12.5px] font-medium text-primary truncate">
                {item.fileName || item.title}
              </div>
              <div className="text-[11px] text-muted tabular-nums">
                {item.type.toUpperCase()} {fileSizeLabel ? `• ${fileSizeLabel}` : ''}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-secondary line-clamp-4 whitespace-pre-line leading-relaxed">
            {cleanPreview || 'Empty note — click to start writing'}
          </p>
        )}
      </div>

      {/* Folder / Primary Tag (Progressive Disclosure) */}
      {(folder || item.tags.length > 0) && (
        <div
          className="flex items-center gap-1.5 pt-0.5 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {folder && (
            <span className="inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-md bg-muted-fill text-secondary shrink-0 max-w-[130px]">
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: folder.color }}
              />
              <span className="truncate">{folder.name}</span>
            </span>
          )}
          {item.tags.slice(0, 1).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onClickTag(t)}
              className="text-[11px] px-2 py-0.5 rounded-md bg-input border border-subtle text-muted hover:text-primary hover:border-default transition truncate max-w-[110px]"
            >
              #{t}
            </button>
          ))}
          {item.tags.length > 1 && (
            <span
              title={item.tags.slice(1).map((t) => `#${t}`).join(', ')}
              className="text-[11px] text-muted tabular-nums shrink-0"
            >
              +{item.tags.length - 1}
            </span>
          )}
        </div>
      )}

      {/* Quiet Footer */}
      <div
        className="pt-2.5 border-t border-subtle flex items-center justify-between text-[11.5px] text-muted"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="tabular-nums">{formatRelativeTime(item.updatedAt)}</span>
        <div className="flex items-center gap-0.5">
          {!item.trashed ? (
            <>
              <button
                type="button"
                onClick={() => onDuplicate(item.id)}
                title="Duplicate"
                className="p-1 rounded-md opacity-0 group-hover:opacity-100 hover:bg-muted-fill hover:text-primary transition"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onTrash(item.id)}
                title="Move to trash"
                className="p-1 rounded-md opacity-0 group-hover:opacity-100 hover:bg-muted-fill hover:text-rose-400 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onRestore(item.id)}
                className="px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-500 hover:bg-emerald-500/20 font-medium flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Restore
              </button>
              <button
                type="button"
                onClick={() => onPermanentDelete(item.id)}
                title="Delete forever"
                className="p-1 rounded-md text-rose-400 hover:bg-rose-500/15"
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
