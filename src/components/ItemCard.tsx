import { useState } from 'react';
import {
  Check,
  CheckSquare,
  ClipboardCopy,
  ExternalLink,
  Files,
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
  onCopyItem?: (item: VaultItem) => void;
  onDuplicate: (id: string) => void;
  onTrash: (id: string) => void;
  onRestore: (id: string) => void;
  onPermanentDelete: (id: string) => void;
  onToggleChecklistLine: (itemId: string, lineIndex: number) => void;
  onClickTag: (tag: string) => void;
}

function getContentTypeLabel(type: VaultItem['type']): string {
  switch (type) {
    case 'code':
      return 'Code';
    case 'csv':
      return 'CSV';
    case 'link':
      return 'Link';
    case 'image':
      return 'Image';
    case 'pdf':
      return 'PDF';
    case 'file':
      return 'File';
    default:
      return 'Prompt';
  }
}

function formatLengthBadge(content: string, fileSizeLabel: string): string {
  const len = content.trim().length;
  if (len > 0) {
    if (len >= 1000) return `${(len / 1000).toFixed(1)}k chars`;
    return `${len} chars`;
  }
  return fileSizeLabel;
}

function dedupePreview(preview: string, title: string): string {
  const cleanPreview = preview.trim();
  const cleanTitle = title.replace(/^[#*\s-]+/, '').trim();
  if (!cleanPreview || !cleanTitle) return cleanPreview;

  const normPreview = cleanPreview.replace(/\s+/g, ' ');
  const normTitle = cleanTitle.replace(/\s+/g, ' ');
  const lowerPreview = normPreview.toLowerCase();
  const lowerTitle = normTitle.toLowerCase();

  let stripped = cleanPreview;

  if (lowerPreview.startsWith(lowerTitle)) {
    const escaped = normTitle
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\s+/g, '\\s+');
    const re = new RegExp(`^\\s*${escaped}[\\s:—–-]*`, 'i');
    stripped = cleanPreview.replace(re, '').trim();
  } else {
    const firstBreak = cleanPreview.indexOf('\n');
    if (firstBreak > 0) {
      const firstLine = cleanPreview.slice(0, firstBreak).trim().toLowerCase();
      if (
        firstLine.length >= 12 &&
        (lowerTitle.startsWith(firstLine) || firstLine.startsWith(lowerTitle.slice(0, 28)))
      ) {
        stripped = cleanPreview.slice(firstBreak + 1).trim();
      }
    }
  }

  return stripped || cleanPreview;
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
  onCopyItem,
  onDuplicate,
  onTrash,
  onRestore,
  onPermanentDelete,
  onToggleChecklistLine,
  onClickTag,
}: ItemCardProps) {
  const [copied, setCopied] = useState(false);

  const cat = getCategoryMeta(item.category);
  const folder = folders.find((f) => f.id === item.folderId);
  const checklistLines = extractChecklistLines(item.content);
  const completedCount = checklistLines.filter((c) => c.checked).length;
  const csvRows = item.type === 'csv' ? parseCSV(item.content).slice(0, 4) : [];
  const firstUrl = item.type === 'link' ? extractFirstUrl(item.content) : null;
  const rawPreview = stripMarkdownPreview(item.content);
  const cleanPreview = dedupePreview(rawPreview, item.title);
  const fileSizeLabel = formatFileSize(item.fileSize);
  const lengthBadge = formatLengthBadge(item.content, fileSizeLabel);
  const badgeColor = folder ? folder.color : cat.dot;
  const badgeLabel = folder ? folder.name : getContentTypeLabel(item.type);

  const handleCopyPrompt = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const textToCopy = item.content || item.title;
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      onCopyItem?.(item);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      onCopyItem?.(item);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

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
        style={{ borderLeft: `3px solid ${badgeColor}` }}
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
          style={{ backgroundColor: badgeColor }}
          title={badgeLabel}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            {item.pinned && <Pin className="w-3 h-3 text-accent shrink-0" />}
            <span className="font-semibold text-[14px] text-primary truncate">{item.title}</span>
            {folder && (
              <span
                className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0"
                style={{
                  backgroundColor: `${folder.color}20`,
                  color: folder.color,
                  border: `1px solid ${folder.color}40`,
                }}
              >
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

        {lengthBadge && (
          <span className="hidden md:inline-block text-[11.5px] text-muted tabular-nums shrink-0 w-24 text-right">
            {lengthBadge}
          </span>
        )}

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
                onClick={handleCopyPrompt}
                title="Copy prompt"
                className={`px-2 py-1 rounded-lg text-[11.5px] font-medium inline-flex items-center gap-1 transition ${
                  copied
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'text-muted hover:text-primary hover:bg-muted-fill'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <ClipboardCopy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
              </button>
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
      className={`group vault-card overflow-hidden flex flex-col cursor-pointer h-full ${
        selected ? 'is-selected' : ''
      }`}
      style={{
        borderColor: selected ? undefined : `${badgeColor}2e`,
      }}
    >
      {/* Subtle Colorful Top Accent Line */}
      <div
        className="h-[3px] w-full opacity-85 group-hover:opacity-100 transition-opacity"
        style={{
          background: `linear-gradient(90deg, ${badgeColor}, ${badgeColor}66 70%, transparent)`,
        }}
      />

      <div className="p-4 flex flex-col gap-3 flex-1 min-h-0">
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
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full truncate max-w-[170px]"
              style={{
                backgroundColor: `${badgeColor}20`,
                color: badgeColor,
                border: `1px solid ${badgeColor}40`,
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: badgeColor }}
              />
              <span className="truncate">{badgeLabel}</span>
            </span>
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

        {/* Tags */}
        {item.tags.length > 0 && (
          <div
            className="flex items-center gap-1.5 pt-0.5 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {item.tags.slice(0, 2).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onClickTag(t)}
                className="text-[11px] px-2 py-0.5 rounded-md bg-input border border-subtle text-muted hover:text-primary hover:border-default transition truncate max-w-[115px]"
              >
                #{t}
              </button>
            ))}
            {item.tags.length > 2 && (
              <span
                title={item.tags.slice(2).map((t) => `#${t}`).join(', ')}
                className="text-[11px] text-muted tabular-nums shrink-0"
              >
                +{item.tags.length - 2}
              </span>
            )}
          </div>
        )}

        {/* Quiet Footer with 1-Click Copy & Length */}
        <div
          className="pt-2.5 border-t border-subtle flex items-center justify-between gap-2 text-[11.5px] text-muted"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1.5 min-w-0 truncate tabular-nums">
            <span>{formatRelativeTime(item.updatedAt)}</span>
            {lengthBadge && (
              <>
                <span className="opacity-50">·</span>
                <span className="truncate">{lengthBadge}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            {!item.trashed ? (
              <>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  title="Copy prompt text"
                  className={`px-2 py-1 rounded-md text-[11.5px] font-medium inline-flex items-center gap-1 transition ${
                    copied
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'text-secondary hover:text-primary hover:bg-muted-fill'
                  }`}
                >
                  {copied ? <Check className="w-3 h-3" /> : <ClipboardCopy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicate(item.id)}
                  title="Duplicate item"
                  className="p-1 rounded-md opacity-0 group-hover:opacity-100 hover:bg-muted-fill hover:text-primary transition"
                >
                  <Files className="w-3.5 h-3.5" />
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
      </div>
    </article>
  );
}
