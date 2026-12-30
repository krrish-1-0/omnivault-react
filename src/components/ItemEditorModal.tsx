import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bold,
  Check,
  CheckSquare,
  Cloud,
  CloudOff,
  RefreshCw,
  Code,
  Copy,
  Download,
  Heading,
  History,
  Italic,
  List,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pin,
  Plus,
  Quote,
  RotateCcw,
  Save,
  Share2,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { VaultFolder, VaultItem } from '../types/vault';
import {
  exportOriginal,
  exportToCSV,
  exportToDOC,
  exportToHTML,
  exportToJSON,
  exportToMD,
  exportToPDF,
  exportToPPTX,
  exportToTXT,
  parseCSV,
  serializeCSV,
} from '../utils/exporters';
import { formatRelativeTime } from '../utils/format';

interface ItemEditorModalProps {
  item: VaultItem;
  folders: VaultFolder[];
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<VaultItem>, snapshotLabel?: string) => void;
  onTrash: (id: string) => void;
  onShareItem: (item: VaultItem) => void;
  syncStatus?: 'loading' | 'saving' | 'synced' | 'offline' | 'error';
  onSyncNow?: () => void;
  onToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

type EditorTab = 'write' | 'split' | 'preview';
type EditorFont = 'sans' | 'serif' | 'mono';

const EDITOR_FONT_KEY = 'omnivault_editor_font';

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a key={idx} href={linkMatch[2]} target="_blank" rel="noopener noreferrer">
          {linkMatch[1]}
        </a>
      );
    }
    return part;
  });
}

function MarkdownPreview({
  src,
  font,
  onToggleLine,
}: {
  src: string;
  font: EditorFont;
  onToggleLine: (lineIdx: number) => void;
}) {
  const lines = (src || '').split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      const start = i;
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      nodes.push(
        <pre key={`code-${start}`}>
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      i++;
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      nodes.push(<hr key={`hr-${i}`} />);
    } else if (line.startsWith('# ')) {
      nodes.push(<h1 key={i}>{renderInlineMarkdown(line.slice(2))}</h1>);
    } else if (line.startsWith('## ')) {
      nodes.push(<h2 key={i}>{renderInlineMarkdown(line.slice(3))}</h2>);
    } else if (line.startsWith('### ')) {
      nodes.push(<h3 key={i}>{renderInlineMarkdown(line.slice(4))}</h3>);
    } else if (line.startsWith('> ')) {
      nodes.push(<blockquote key={i}>{renderInlineMarkdown(line.slice(2))}</blockquote>);
    } else {
      const checkMatch = line.match(/^\s*[-*]\s*\[([ xX])\]\s*(.*)$/);
      if (checkMatch) {
        const done = checkMatch[1].toLowerCase() === 'x';
        const lineIndex = i;
        nodes.push(
          <label
            key={i}
            className="flex items-start gap-2.5 py-1 cursor-pointer hover:text-primary transition"
          >
            <input
              type="checkbox"
              checked={done}
              onChange={() => onToggleLine(lineIndex)}
              className="mt-1 accent-[var(--accent)] rounded shrink-0"
            />
            <span className={done ? 'line-through text-muted' : ''}>
              {renderInlineMarkdown(checkMatch[2])}
            </span>
          </label>
        );
      } else if (/^\s*[-*]\s+/.test(line)) {
        nodes.push(
          <li key={i} className="ml-5 list-disc py-0.5">
            {renderInlineMarkdown(line.replace(/^\s*[-*]\s+/, ''))}
          </li>
        );
      } else if (!line.trim()) {
        nodes.push(<div key={i} className="h-2" />);
      } else {
        nodes.push(<p key={i}>{renderInlineMarkdown(line)}</p>);
      }
    }
    i++;
  }

  return (
    <div
      className={`ov-prose ${
        font === 'serif' ? 'is-serif' : font === 'mono' ? 'is-mono' : ''
      }`}
    >
      {nodes.length ? nodes : <p className="text-muted">Nothing to preview yet.</p>}
    </div>
  );
}

export function ItemEditorModal({
  item,
  folders,
  onClose,
  onUpdate,
  onTrash,
  onShareItem,
  syncStatus = 'synced',
  onSyncNow,
  onToast,
}: ItemEditorModalProps) {
  const [zenMode, setZenMode] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>('write');
  const [editorFont, setEditorFont] = useState<EditorFont>(() => {
    try {
      const saved = localStorage.getItem(EDITOR_FONT_KEY);
      if (saved === 'serif' || saved === 'mono' || saved === 'sans') return saved;
    } catch {
      // ignore
    }
    return item.type === 'code' ? 'mono' : 'sans';
  });
  const [showHistory, setShowHistory] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [sortColAsc, setSortColAsc] = useState<{ col: number; asc: boolean } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);


  // Stop speech synthesis cleanly on close/unmount
  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  // Outside click for menus
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) setExportOpen(false);
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Layered Escape + Ctrl/Cmd+S snapshot shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onUpdate(item.id, {}, 'Saved snapshot');
        onSyncNow?.();
        onToast('Saved snapshot & syncing to Cloudflare', 'success');
        return;
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (exportOpen) setExportOpen(false);
        else if (moreOpen) setMoreOpen(false);
        else if (showHistory) setShowHistory(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [exportOpen, moreOpen, showHistory, onClose, onUpdate, item.id, onToast]);

  const changeFont = (next: EditorFont) => {
    setEditorFont(next);
    try {
      localStorage.setItem(EDITOR_FONT_KEY, next);
    } catch {
      // ignore
    }
  };

  const wordCount = useMemo(() => {
    const t = (item.content || '').trim();
    return t ? t.split(/\s+/).length : 0;
  }, [item.content]);

  const charCount = (item.content || '').length;

  const insertFormat = (prefix: string, suffix = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = item.content.slice(start, end);
    const next =
      item.content.slice(0, start) + prefix + selected + suffix + item.content.slice(end);
    onUpdate(item.id, { content: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, end + prefix.length);
    });
  };

  const toggleLineCheckbox = (lineIdx: number) => {
    const lines = (item.content || '').split(/\r?\n/);
    const line = lines[lineIdx];
    if (line === undefined) return;
    if (/^(\s*[-*]\s*)\[ \]/.test(line)) {
      lines[lineIdx] = line.replace(/^(\s*[-*]\s*)\[ \]/, '$1[x]');
    } else if (/^(\s*[-*]\s*)\[[xX]\]/.test(line)) {
      lines[lineIdx] = line.replace(/^(\s*[-*]\s*)\[[xX]\]/, '$1[ ]');
    }
    onUpdate(item.id, { content: lines.join('\n') });
  };

  const toggleSpeak = () => {
    if (!('speechSynthesis' in window)) {
      onToast('Read aloud is not supported in this browser', 'warning');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(`${item.title}. ${item.content}`);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
  };

  const addTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tagInput.trim().replace(/^#/, '').toLowerCase();
    if (!cleaned) return;
    if (!item.tags.includes(cleaned)) {
      onUpdate(item.id, { tags: [...item.tags, cleaned] });
    }
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    onUpdate(item.id, { tags: item.tags.filter((t) => t !== tag) });
  };

  // CSV Spreadsheet helpers
  const csvRows = useMemo(() => {
    if (item.type !== 'csv') return [];
    const parsed = parseCSV(item.content || '');
    return parsed.length > 0 ? parsed : [['Column 1', 'Column 2'], ['', '']];
  }, [item.content, item.type]);

  const updateCsvCell = (r: number, c: number, val: string) => {
    const next = csvRows.map((row, rIdx) =>
      rIdx === r ? row.map((cell, cIdx) => (cIdx === c ? val : cell)) : row
    );
    onUpdate(item.id, { content: serializeCSV(next) });
  };

  const addCsvRow = () => {
    const cols = csvRows[0]?.length || 2;
    onUpdate(item.id, { content: serializeCSV([...csvRows, Array(cols).fill('')]) });
  };

  const deleteCsvRow = (rIdx: number) => {
    if (csvRows.length <= 2 || rIdx === 0) return;
    onUpdate(item.id, { content: serializeCSV(csvRows.filter((_, idx) => idx !== rIdx)) });
  };

  const addCsvCol = () => {
    onUpdate(item.id, {
      content: serializeCSV(csvRows.map((row, idx) => [...row, idx === 0 ? `Column ${row.length + 1}` : ''])),
    });
  };

  const sortCsvByColumn = (colIdx: number) => {
    if (csvRows.length <= 1) return;
    const asc = sortColAsc?.col === colIdx ? !sortColAsc.asc : true;
    const header = csvRows[0];
    const body = [...csvRows.slice(1)].sort((a, b) => {
      const va = a[colIdx] || '';
      const vb = b[colIdx] || '';
      const na = Number(va);
      const nb = Number(vb);
      if (!Number.isNaN(na) && !Number.isNaN(nb) && va !== '' && vb !== '') {
        return asc ? na - nb : nb - na;
      }
      return asc ? va.localeCompare(vb) : vb.localeCompare(va);
    });
    setSortColAsc({ col: colIdx, asc });
    onUpdate(item.id, { content: serializeCSV([header, ...body]) });
  };

  const exportOptions = [
    { label: 'PDF Document', ext: 'PDF', fn: () => exportToPDF(item) },
    { label: 'PowerPoint Slides', ext: 'PPTX', fn: () => exportToPPTX(item) },
    { label: 'Spreadsheet', ext: 'CSV', fn: () => exportToCSV(item) },
    { label: 'Word Document', ext: 'DOC', fn: () => exportToDOC(item) },
    { label: 'Markdown', ext: 'MD', fn: () => exportToMD(item) },
    { label: 'Web Page', ext: 'HTML', fn: () => exportToHTML(item) },
    { label: 'Plain Text', ext: 'TXT', fn: () => exportToTXT(item) },
    { label: 'Raw Data', ext: 'JSON', fn: () => exportToJSON(item) },
  ];

  const isTextEditor = !(
    (item.type === 'image' && item.dataUrl) ||
    (item.type === 'pdf' && item.dataUrl) ||
    item.type === 'csv'
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px] flex items-center justify-center p-0 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-surface border border-default shadow-modal flex flex-col w-full overflow-hidden animate-scale-in ${
          zenMode
            ? 'h-full max-w-none rounded-none border-0'
            : 'h-[100dvh] sm:h-[90vh] sm:max-w-5xl sm:rounded-2xl'
        }`}
      >
        {/* Single Clean Top Bar */}
        <div className="h-14 px-3 sm:px-4 border-b border-subtle flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="btn-ghost px-2 py-1.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5"
              title="Close (Esc)"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </button>

            <span className="h-4 w-px bg-[var(--border-subtle)] hidden sm:block" />

            {/* Folder Selector */}
            <div className="hidden md:flex items-center gap-1.5 text-[12.5px]">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    folders.find((f) => f.id === item.folderId)?.color || 'var(--accent)',
                }}
              />
              <select
                value={item.folderId || ''}
                onChange={(e) => onUpdate(item.id, { folderId: e.target.value || null })}
                aria-label="Folder"
                className="bg-transparent text-secondary hover:text-primary font-medium focus:outline-none cursor-pointer rounded-md px-1.5 py-0.5 hover:bg-muted-fill"
              >
                <option value="" className="bg-surface text-primary">
                  My Drive (Unfiled)
                </option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id} className="bg-surface text-primary">
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onSyncNow?.()}
              title="Click to force sync to Cloudflare KV"
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11.5px] font-medium mr-1.5 transition ${
                syncStatus === 'error'
                  ? 'border-rose-500/40 bg-rose-500/12 text-rose-400'
                  : syncStatus === 'saving' || syncStatus === 'loading'
                    ? 'border-amber-500/35 bg-amber-500/12 text-amber-300'
                    : syncStatus === 'offline'
                      ? 'border-slate-500/35 bg-slate-500/12 text-slate-300'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
              }`}
            >
              {syncStatus === 'saving' || syncStatus === 'loading' ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : syncStatus === 'error' || syncStatus === 'offline' ? (
                <CloudOff className="w-3 h-3" />
              ) : (
                <Cloud className="w-3 h-3" />
              )}
              <span>
                {syncStatus === 'saving'
                  ? 'Saving…'
                  : syncStatus === 'loading'
                    ? 'Syncing…'
                    : syncStatus === 'error'
                      ? 'Retry Sync'
                      : syncStatus === 'offline'
                        ? 'Local only'
                        : 'Cloudflare Saved'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdate(item.id, { pinned: !item.pinned })}
              title={item.pinned ? 'Unpin' : 'Pin'}
              className={`btn-ghost p-2 rounded-lg ${item.pinned ? 'is-active' : ''}`}
            >
              <Pin className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onUpdate(item.id, { starred: !item.starred })}
              title={item.starred ? 'Unstar' : 'Star'}
              className={`btn-ghost p-2 rounded-lg ${item.starred ? 'text-amber-400' : ''}`}
            >
              <Star className={`w-4 h-4 ${item.starred ? 'fill-amber-400' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => onShareItem(item)}
              title="Share link"
              className="btn-ghost p-2 rounded-lg"
            >
              <Share2 className="w-4 h-4" />
            </button>

            {/* Export Dropdown */}
            <div className="relative" ref={exportRef}>
              <button
                type="button"
                onClick={() => setExportOpen((v) => !v)}
                className="btn-secondary h-8 px-2.5 rounded-lg text-[12.5px] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>

              {exportOpen && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-elevated border border-default shadow-popover p-1.5 z-50 animate-scale-in">
                  {exportOptions.map((opt) => (
                    <button
                      key={opt.ext}
                      type="button"
                      onClick={() => {
                        opt.fn();
                        onToast(`Exported ${opt.ext}`, 'success');
                        setExportOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
                    >
                      <span>{opt.label}</span>
                      <span className="text-[11px] font-mono text-muted">{opt.ext}</span>
                    </button>
                  ))}
                  {item.dataUrl && (
                    <>
                      <div className="my-1 border-t border-subtle" />
                      <button
                        type="button"
                        onClick={() => {
                          exportOriginal(item);
                          setExportOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] text-accent hover:bg-muted-fill transition text-left font-medium"
                      >
                        <span>Original file</span>
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* More Dropdown */}
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                title="More actions"
                className="btn-ghost p-2 rounded-lg"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {moreOpen && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-elevated border border-default shadow-popover p-1.5 z-50 animate-scale-in">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate(item.id, {}, 'Manual snapshot');
                      onToast('Snapshot saved', 'success');
                      setMoreOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition"
                  >
                    <Save className="w-4 h-4 text-muted" /> Save snapshot
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowHistory((v) => !v);
                      setMoreOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition"
                  >
                    <span className="flex items-center gap-2.5">
                      <History className="w-4 h-4 text-muted" /> Version history
                    </span>
                    <span className="text-[11px] text-muted tabular-nums">
                      {item.versions.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(item.content || '');
                      onToast('Copied to clipboard', 'success');
                      setMoreOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition"
                  >
                    <Copy className="w-4 h-4 text-muted" /> Copy content
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleSpeak();
                      setMoreOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition"
                  >
                    {speaking ? (
                      <VolumeX className="w-4 h-4 text-muted" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-muted" />
                    )}
                    {speaking ? 'Stop reading' : 'Read aloud'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZenMode((z) => !z);
                      setMoreOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition"
                  >
                    {zenMode ? (
                      <Minimize2 className="w-4 h-4 text-muted" />
                    ) : (
                      <Maximize2 className="w-4 h-4 text-muted" />
                    )}
                    {zenMode ? 'Exit full screen' : 'Full screen focus'}
                  </button>
                  <div className="my-1 border-t border-subtle" />
                  <button
                    type="button"
                    onClick={() => {
                      onTrash(item.id);
                      onClose();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-rose-400 hover:bg-rose-500/10 transition"
                  >
                    <Trash2 className="w-4 h-4" /> Move to trash
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Main Body + Optional History Drawer */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {/* Image Viewer */}
            {item.type === 'image' && item.dataUrl ? (
              <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center gap-5 bg-app/50">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => onUpdate(item.id, { title: e.target.value })}
                  className="w-full max-w-2xl bg-transparent text-2xl font-semibold tracking-tight text-primary text-center focus:outline-none"
                  placeholder="Untitled image"
                />
                <img
                  src={item.dataUrl}
                  alt={item.title}
                  className="max-h-[60vh] rounded-xl border border-subtle shadow-sm"
                />
                <textarea
                  value={item.content}
                  onChange={(e) => onUpdate(item.id, { content: e.target.value })}
                  placeholder="Add a caption or notes…"
                  className="field-input w-full max-w-2xl h-24 rounded-xl p-3.5 text-sm resize-none"
                />
              </div>
            ) : item.type === 'pdf' && item.dataUrl ? (
              <div className="flex-1 flex flex-col min-h-0">
                <iframe title={item.title} src={item.dataUrl} className="w-full flex-1 border-0" />
              </div>
            ) : item.type === 'csv' ? (
              /* Crisp CSV Spreadsheet Editor */
              <div className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 gap-4 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => onUpdate(item.id, { title: e.target.value })}
                    className="flex-1 min-w-[200px] bg-transparent text-xl sm:text-2xl font-semibold tracking-tight text-primary focus:outline-none"
                    placeholder="Untitled spreadsheet"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={addCsvRow}
                      className="btn-secondary h-8 px-2.5 rounded-lg text-xs flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Row
                    </button>
                    <button
                      type="button"
                      onClick={addCsvCol}
                      className="btn-secondary h-8 px-2.5 rounded-lg text-xs flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Column
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-auto rounded-xl border border-subtle bg-input">
                  <table className="w-full border-collapse text-[13px]">
                    <tbody>
                      {csvRows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className={`group ${
                            rIdx === 0
                              ? 'bg-surface font-semibold sticky top-0 z-10'
                              : 'border-t border-subtle hover:bg-muted-fill'
                          }`}
                        >
                          <td className="px-2 py-2 text-muted text-[11px] border-r border-subtle w-10 text-center tabular-nums">
                            {rIdx === 0 ? '#' : rIdx}
                          </td>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="border-r border-subtle min-w-[130px]">
                              <div className="flex items-center">
                                <input
                                  type="text"
                                  value={cell}
                                  onChange={(e) => updateCsvCell(rIdx, cIdx, e.target.value)}
                                  className="w-full bg-transparent px-3 py-2 text-primary focus:outline-none focus:bg-[var(--accent-soft)] tabular-nums"
                                />
                                {rIdx === 0 && (
                                  <button
                                    type="button"
                                    onClick={() => sortCsvByColumn(cIdx)}
                                    title="Sort column"
                                    className="p-1.5 text-muted hover:text-primary shrink-0"
                                  >
                                    <ArrowUpDown className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          ))}
                          <td className="w-9 text-center">
                            {rIdx > 0 && csvRows.length > 2 && (
                              <button
                                type="button"
                                onClick={() => deleteCsvRow(rIdx)}
                                title="Delete row"
                                className="opacity-0 group-hover:opacity-100 p-1 text-muted hover:text-rose-400 transition"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* Clean Document Editor */
              <>
                {/* Quiet Formatting & Mode Bar */}
                <div className="px-3 sm:px-6 py-2 border-b border-subtle flex items-center justify-between gap-2 shrink-0 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => insertFormat('**', '**')}
                      title="Bold"
                      className="btn-ghost p-1.5 rounded-md"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('*', '*')}
                      title="Italic"
                      className="btn-ghost p-1.5 rounded-md"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('## ')}
                      title="Heading"
                      className="btn-ghost p-1.5 rounded-md"
                    >
                      <Heading className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('- ')}
                      title="Bullet list"
                      className="btn-ghost p-1.5 rounded-md"
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('- [ ] ')}
                      title="Checklist item"
                      className="btn-ghost p-1.5 rounded-md"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('> ')}
                      title="Quote"
                      className="btn-ghost p-1.5 rounded-md"
                    >
                      <Quote className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('`', '`')}
                      title="Inline code"
                      className="btn-ghost p-1.5 rounded-md"
                    >
                      <Code className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Typography + Mode Switch */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="hidden md:inline-flex rounded-lg bg-input border border-subtle p-0.5">
                      {(
                        [
                          { id: 'sans', label: 'Sans' },
                          { id: 'serif', label: 'Serif' },
                          { id: 'mono', label: 'Mono' },
                        ] as { id: EditorFont; label: string }[]
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => changeFont(f.id)}
                          title={`Switch font to ${f.label}`}
                          className={`px-2 py-1 rounded-md text-[11.5px] font-medium transition ${
                            f.id === 'serif' ? 'font-serif-editor' : f.id === 'mono' ? 'font-mono' : ''
                          } ${
                            editorFont === f.id
                              ? 'bg-surface text-primary shadow-sm'
                              : 'text-muted hover:text-primary'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="inline-flex rounded-lg bg-input border border-subtle p-0.5 shrink-0">
                      {(['write', 'split', 'preview'] as EditorTab[]).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setEditorTab(tab)}
                          className={`px-2.5 py-1 rounded-md text-[12px] font-medium capitalize transition ${
                            tab === 'split' ? 'hidden sm:inline-block' : ''
                          } ${
                            editorTab === tab
                              ? 'bg-surface text-primary shadow-sm'
                              : 'text-muted hover:text-primary'
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Writing Canvas */}
                <div className="flex-1 flex min-h-0 overflow-hidden">
                  {/* Write Pane */}
                  {editorTab !== 'preview' && (
                    <div
                      className={`flex-1 flex flex-col min-w-0 overflow-y-auto ${
                        editorTab === 'split' ? 'border-r border-subtle' : ''
                      }`}
                    >
                      <div
                        className={`flex-1 flex flex-col w-full mx-auto px-5 sm:px-8 pt-7 pb-10 ${
                          editorTab === 'split' ? 'max-w-none' : 'max-w-[68ch]'
                        }`}
                      >
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => onUpdate(item.id, { title: e.target.value })}
                          placeholder="Untitled"
                          className={`w-full bg-transparent text-2xl sm:text-[30px] font-bold tracking-tight text-primary placeholder:text-muted focus:outline-none mb-2 ${
                            editorFont === 'serif' ? 'font-serif-editor' : ''
                          }`}
                        />

                        {/* Inline Tags */}
                        <div className="flex flex-wrap items-center gap-1.5 mb-5">
                          {item.tags.map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted-fill text-[12px] text-secondary"
                            >
                              #{t}
                              <button
                                type="button"
                                onClick={() => removeTag(t)}
                                className="hover:text-rose-400"
                                aria-label={`Remove tag ${t}`}
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          <form onSubmit={addTag} className="inline-flex">
                            <input
                              type="text"
                              value={tagInput}
                              onChange={(e) => setTagInput(e.target.value)}
                              placeholder="+ Add tag"
                              className="bg-transparent text-[12px] text-secondary placeholder:text-muted w-24 focus:outline-none focus:text-primary"
                            />
                          </form>
                        </div>

                        <textarea
                          ref={textareaRef}
                          value={item.content}
                          onChange={(e) => onUpdate(item.id, { content: e.target.value })}
                          placeholder="Start writing…"
                          className={`flex-1 min-h-[260px] w-full resize-none bg-transparent text-primary placeholder:text-muted focus:outline-none ${
                            editorFont === 'serif'
                              ? 'font-serif-editor text-[17.5px] leading-[1.78]'
                              : editorFont === 'mono' || item.type === 'code'
                                ? 'font-mono text-[13px] leading-[1.68]'
                                : 'text-[15.5px] leading-[1.75]'
                          }`}
                        />
                      </div>
                    </div>
                  )}

                  {/* Preview Pane */}
                  {(editorTab === 'preview' || editorTab === 'split') && (
                    <div className="flex-1 overflow-y-auto bg-app/35">
                      <div
                        className={`mx-auto px-5 sm:px-8 pt-7 pb-10 ${
                          editorTab === 'split' ? 'max-w-none' : 'max-w-[68ch]'
                        }`}
                      >
                        <h1
                          className={`text-2xl sm:text-[30px] font-bold tracking-tight text-primary mb-4 ${
                            editorFont === 'serif' ? 'font-serif-editor' : ''
                          }`}
                        >
                          {item.title || 'Untitled'}
                        </h1>
                        <MarkdownPreview
                          src={item.content}
                          font={editorFont}
                          onToggleLine={toggleLineCheckbox}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Quiet Bottom Status Line */}
            {isTextEditor && (
              <div className="h-9 px-4 sm:px-6 border-t border-subtle flex items-center justify-between text-[11.5px] text-muted shrink-0">
                <span className="tabular-nums">
                  {wordCount} words · {charCount} chars · ~{Math.max(1, Math.ceil(wordCount / 220))} min read
                </span>
                <span className="tabular-nums">Edited {formatRelativeTime(item.updatedAt)}</span>
              </div>
            )}
          </div>

          {/* Slide-over Version History */}
          {showHistory && (
            <aside className="w-72 border-l border-subtle bg-sidebar flex flex-col shrink-0">
              <div className="px-4 py-3 border-b border-subtle flex items-center justify-between">
                <span className="text-[13px] font-semibold text-primary">Version History</span>
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="btn-ghost p-1 rounded-md"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {item.versions.length === 0 ? (
                  <p className="text-[12.5px] text-muted text-center py-8 leading-relaxed">
                    No snapshots yet. Save one from the <strong>More</strong> menu to keep a restore point.
                  </p>
                ) : (
                  item.versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="p-3 rounded-xl bg-surface border border-subtle space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-medium text-primary">{ver.label || 'Snapshot'}</span>
                        <span className="text-muted tabular-nums">
                          {formatRelativeTime(ver.savedAt)}
                        </span>
                      </div>
                      <p className="text-[12px] text-muted line-clamp-2">{ver.content}</p>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdate(
                            item.id,
                            { title: ver.title, content: ver.content },
                            'Before restore'
                          );
                          onToast('Version restored', 'success');
                        }}
                        className="btn-secondary w-full py-1.5 rounded-lg text-[12px] flex items-center justify-center gap-1.5"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                    </div>
                  ))
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
