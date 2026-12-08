import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Bold,
  CheckSquare,
  Code,
  Columns,
  Copy,
  Download,
  Eye,
  Heading,
  History,
  Italic,
  List,
  Maximize2,
  Minimize2,
  Pin,
  Plus,
  RotateCcw,
  Save,
  Share2,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../constants/categories';
import type { CategoryId, VaultFolder, VaultItem } from '../types/vault';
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

interface ItemEditorModalProps {
  item: VaultItem;
  folders: VaultFolder[];
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<VaultItem>, snapshotLabel?: string) => void;
  onTrash: (id: string) => void;
  onShareItem: (item: VaultItem) => void;
  onToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function ItemEditorModal({
  item,
  folders,
  onClose,
  onUpdate,
  onTrash,
  onShareItem,
  onToast,
}: ItemEditorModalProps) {
  const [zenMode, setZenMode] = useState(false);
  const [splitPreview, setSplitPreview] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [sortColAsc, setSortColAsc] = useState<{ col: number; asc: boolean } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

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

  const toggleSpeak = () => {
    if (!('speechSynthesis' in window)) {
      onToast('Read Aloud is not supported in this browser.', 'warning');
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
    const next = [...csvRows, Array(cols).fill('')];
    onUpdate(item.id, { content: serializeCSV(next) });
  };

  const addCsvCol = () => {
    const next = csvRows.map((row, idx) => [...row, idx === 0 ? `Col ${row.length + 1}` : '']);
    onUpdate(item.id, { content: serializeCSV(next) });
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

  const renderSimpleMarkdownPreview = (src: string) => {
    return src.split(/\r?\n/).map((line, i) => {
      if (line.startsWith('# ')) {
        return (
          <h1 key={i} className="text-xl font-bold mt-3 mb-1.5 text-primary">
            {line.slice(2)}
          </h1>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <h2 key={i} className="text-lg font-bold mt-2.5 mb-1 text-primary">
            {line.slice(3)}
          </h2>
        );
      }
      if (line.startsWith('### ')) {
        return (
          <h3 key={i} className="text-base font-semibold mt-2 mb-1 text-primary">
            {line.slice(4)}
          </h3>
        );
      }
      const checkMatch = line.match(/^\s*[-*]\s*\[([ xX])\]\s*(.*)$/);
      if (checkMatch) {
        const done = checkMatch[1].toLowerCase() === 'x';
        return (
          <div key={i} className="flex items-center gap-2 py-0.5 text-sm">
            <input type="checkbox" readOnly checked={done} className="accent-cyan-400" />
            <span className={done ? 'line-through text-muted' : 'text-secondary'}>
              {checkMatch[2]}
            </span>
          </div>
        );
      }
      if (/^\s*[-*]\s+/.test(line)) {
        return (
          <li key={i} className="ml-5 list-disc text-sm text-secondary py-0.5">
            {line.replace(/^\s*[-*]\s+/, '')}
          </li>
        );
      }
      if (!line.trim()) return <div key={i} className="h-2" />;
      return (
        <p key={i} className="text-sm text-secondary leading-relaxed">
          {line}
        </p>
      );
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4">
      <div
        className={`bg-sidebar border border-subtle shadow-2xl flex flex-col w-full ${
          zenMode ? 'h-full max-w-none rounded-none' : 'h-full sm:h-[92vh] sm:max-w-6xl sm:rounded-2xl'
        } overflow-hidden`}
      >
        {/* Top Bar */}
        <div className="px-4 py-3 border-b border-subtle flex flex-wrap items-center justify-between gap-2 bg-card/60">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <input
              type="text"
              value={item.title}
              onChange={(e) => onUpdate(item.id, { title: e.target.value })}
              className="flex-1 bg-transparent font-bold text-base sm:text-lg text-primary focus:outline-none border-b border-transparent focus:border-cyan-500 pb-0.5"
              placeholder="Untitled item..."
            />
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-medium shrink-0">
              Auto-Saved
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onUpdate(item.id, {}, 'Manual Snapshot');
                onToast('Saved version snapshot!', 'success');
              }}
              title="Save Version Snapshot"
              className="btn-ghost px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1"
            >
              <Save className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Snapshot</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              title="Version History"
              className={`btn-ghost px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1 ${
                showHistory ? 'border-cyan-500 text-cyan-400' : ''
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">History ({item.versions.length})</span>
            </button>

            <button
              type="button"
              onClick={toggleSpeak}
              title="Read Aloud (TTS)"
              className={`btn-ghost p-1.5 rounded-lg ${speaking ? 'text-cyan-400 border-cyan-500' : ''}`}
            >
              {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => onUpdate(item.id, { pinned: !item.pinned })}
              title={item.pinned ? 'Unpin' : 'Pin to top'}
              className={`btn-ghost p-1.5 rounded-lg ${item.pinned ? 'text-cyan-400' : ''}`}
            >
              <Pin className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onUpdate(item.id, { starred: !item.starred })}
              title={item.starred ? 'Unstar' : 'Star'}
              className={`btn-ghost p-1.5 rounded-lg ${item.starred ? 'text-amber-400' : ''}`}
            >
              <Star className={`w-4 h-4 ${item.starred ? 'fill-amber-400' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => onShareItem(item)}
              title="Share Link"
              className="btn-ghost p-1.5 rounded-lg text-emerald-400"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setZenMode((z) => !z)}
              title={zenMode ? 'Exit Zen Mode' : 'Zen Focus Mode'}
              className="btn-ghost p-1.5 rounded-lg"
            >
              {zenMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                onTrash(item.id);
                onClose();
              }}
              title="Move to Trash"
              className="btn-ghost p-1.5 rounded-lg hover:text-rose-400"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Close Editor (Esc)"
              className="btn-ghost p-1.5 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Metadata + Universal Exporters Bar */}
        {!zenMode && (
          <div className="px-4 py-2.5 border-b border-subtle bg-input/50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={item.category}
                onChange={(e) => onUpdate(item.id, { category: e.target.value as CategoryId })}
                className="bg-card border border-subtle rounded-lg px-2.5 py-1 text-xs text-primary focus:outline-none focus:border-cyan-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id}
                  </option>
                ))}
              </select>

              <select
                value={item.folderId || ''}
                onChange={(e) => onUpdate(item.id, { folderId: e.target.value || null })}
                className="bg-card border border-subtle rounded-lg px-2.5 py-1 text-xs text-primary focus:outline-none focus:border-cyan-500"
              >
                <option value="">No Folder</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>

              <form onSubmit={addTag} className="flex items-center gap-1">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="+ Add tag"
                  className="w-24 bg-card border border-subtle rounded-lg px-2 py-1 text-xs text-primary placeholder:text-muted focus:outline-none focus:border-cyan-500"
                />
              </form>

              {item.tags.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-card border border-subtle text-[11px] text-secondary"
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() => removeTag(t)}
                    className="hover:text-rose-400"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>

            {/* Universal Export Buttons */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] text-muted mr-1 flex items-center gap-1">
                <Download className="w-3 h-3" /> Export:
              </span>
              {[
                { label: 'PDF', fn: () => exportToPDF(item) },
                { label: 'PPTX', fn: () => exportToPPTX(item) },
                { label: 'CSV', fn: () => exportToCSV(item) },
                { label: 'DOC', fn: () => exportToDOC(item) },
                { label: 'MD', fn: () => exportToMD(item) },
                { label: 'TXT', fn: () => exportToTXT(item) },
                { label: 'HTML', fn: () => exportToHTML(item) },
                { label: 'JSON', fn: () => exportToJSON(item) },
              ].map((exp) => (
                <button
                  key={exp.label}
                  type="button"
                  onClick={() => {
                    exp.fn();
                    onToast(`Downloaded ${exp.label}`, 'success');
                  }}
                  className="px-2 py-1 rounded-md bg-card border border-subtle hover:border-cyan-500 text-[11px] font-medium text-secondary hover:text-primary transition"
                >
                  {exp.label}
                </button>
              ))}
              {item.dataUrl && (
                <button
                  type="button"
                  onClick={() => exportOriginal(item)}
                  className="px-2 py-1 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-[11px] font-medium text-cyan-300"
                >
                  Original
                </button>
              )}
            </div>
          </div>
        )}

        {/* Editor Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {item.type === 'image' && item.dataUrl ? (
              <div className="flex-1 overflow-auto p-6 flex flex-col items-center justify-center gap-4 bg-app/50">
                <img
                  src={item.dataUrl}
                  alt={item.title}
                  className="max-h-[65vh] rounded-2xl border border-subtle shadow-lg"
                />
                <textarea
                  value={item.content}
                  onChange={(e) => onUpdate(item.id, { content: e.target.value })}
                  placeholder="Add notes or caption for this image (auto-saves)..."
                  className="w-full max-w-2xl h-24 bg-input border border-subtle rounded-xl p-3 text-sm text-primary focus:outline-none focus:border-cyan-500"
                />
              </div>
            ) : item.type === 'pdf' && item.dataUrl ? (
              <div className="flex-1 flex flex-col">
                <iframe title={item.title} src={item.dataUrl} className="w-full flex-1 border-0" />
              </div>
            ) : item.type === 'csv' ? (
              <div className="flex-1 flex flex-col overflow-hidden p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={addCsvRow}
                      className="btn-ghost px-3 py-1.5 rounded-lg text-xs flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" /> Add Row
                    </button>
                    <button
                      type="button"
                      onClick={addCsvCol}
                      className="btn-ghost px-3 py-1.5 rounded-lg text-xs flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5 text-cyan-400" /> Add Column
                    </button>
                  </div>
                  <span className="text-xs text-muted">
                    Click column headers to sort • Edits auto-save live
                  </span>
                </div>

                <div className="flex-1 overflow-auto border border-subtle rounded-xl bg-input">
                  <table className="w-full border-collapse text-xs">
                    <tbody>
                      {csvRows.map((row, rIdx) => (
                        <tr key={rIdx} className={rIdx === 0 ? 'bg-card font-semibold sticky top-0 z-10' : 'border-t border-subtle'}>
                          <td className="px-2 py-1.5 text-muted text-[10px] border-r border-subtle w-8 text-center">
                            {rIdx === 0 ? '#' : rIdx}
                          </td>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="border-r border-subtle min-w-[120px]">
                              <div className="flex items-center">
                                <input
                                  type="text"
                                  value={cell}
                                  onChange={(e) => updateCsvCell(rIdx, cIdx, e.target.value)}
                                  className="w-full bg-transparent px-2.5 py-1.5 text-primary focus:outline-none focus:bg-card"
                                />
                                {rIdx === 0 && (
                                  <button
                                    type="button"
                                    onClick={() => sortCsvByColumn(cIdx)}
                                    title="Sort by column"
                                    className="p-1 text-muted hover:text-cyan-400 shrink-0"
                                  >
                                    <ArrowUpDown className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <>
                {/* Rich Markdown Formatting Toolbar */}
                <div className="px-4 py-2 border-b border-subtle bg-card/40 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => insertFormat('**', '**')}
                      title="Bold"
                      className="p-1.5 rounded-lg hover:bg-input text-secondary hover:text-primary"
                    >
                      <Bold className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('*', '*')}
                      title="Italic"
                      className="p-1.5 rounded-lg hover:bg-input text-secondary hover:text-primary"
                    >
                      <Italic className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('## ')}
                      title="Heading"
                      className="p-1.5 rounded-lg hover:bg-input text-secondary hover:text-primary"
                    >
                      <Heading className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('- ')}
                      title="Bullet List"
                      className="p-1.5 rounded-lg hover:bg-input text-secondary hover:text-primary"
                    >
                      <List className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('- [ ] ')}
                      title="Checklist Item"
                      className="p-1.5 rounded-lg hover:bg-input text-secondary hover:text-primary"
                    >
                      <CheckSquare className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormat('`', '`')}
                      title="Inline Code"
                      className="p-1.5 rounded-lg hover:bg-input text-secondary hover:text-primary"
                    >
                      <Code className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(item.content || '');
                        onToast('Copied content to clipboard', 'success');
                      }}
                      className="btn-ghost px-2.5 py-1 rounded-lg text-xs flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitPreview((p) => !p)}
                      className={`btn-ghost px-2.5 py-1 rounded-lg text-xs flex items-center gap-1 ${
                        splitPreview ? 'border-cyan-500 text-cyan-400' : ''
                      }`}
                    >
                      {splitPreview ? <Columns className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {splitPreview ? 'Split Preview' : 'Live Preview'}
                    </button>
                  </div>
                </div>

                {/* Textarea + Optional Live Split Preview */}
                <div className="flex-1 flex min-h-0 overflow-hidden">
                  <textarea
                    ref={textareaRef}
                    value={item.content}
                    onChange={(e) => onUpdate(item.id, { content: e.target.value })}
                    placeholder="Start writing... Everything auto-saves locally and syncs across tabs in real time."
                    className={`flex-1 h-full resize-none bg-transparent p-5 text-sm leading-relaxed text-primary focus:outline-none ${
                      item.type === 'code' ? 'font-mono text-xs' : ''
                    } ${splitPreview ? 'border-r border-subtle' : ''}`}
                  />
                  {splitPreview && (
                    <div className="flex-1 h-full overflow-y-auto p-5 bg-app/40">
                      {renderSimpleMarkdownPreview(item.content)}
                    </div>
                  )}
                </div>

                {/* Live Word/Char Status Footer */}
                <div className="px-4 py-1.5 border-t border-subtle bg-card/40 flex items-center justify-between text-[11px] text-muted">
                  <span>
                    {wordCount} words • {charCount} chars • ~{Math.max(1, Math.ceil(wordCount / 200))} min read
                  </span>
                  <span>Last updated: {new Date(item.updatedAt).toLocaleTimeString()}</span>
                </div>
              </>
            )}
          </div>

          {/* Version History Drawer */}
          {showHistory && (
            <div className="w-72 border-l border-subtle bg-card/50 flex flex-col overflow-hidden shrink-0">
              <div className="p-3 border-b border-subtle flex items-center justify-between">
                <span className="font-semibold text-xs">Version History</span>
                <button type="button" onClick={() => setShowHistory(false)} className="text-muted hover:text-primary">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                {item.versions.length === 0 ? (
                  <div className="text-xs text-muted text-center py-6">
                    No snapshots yet. Click <strong>Snapshot</strong> in the top bar to save a restore point.
                  </div>
                ) : (
                  item.versions.map((ver) => (
                    <div key={ver.id} className="p-2.5 rounded-xl bg-input border border-subtle space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-cyan-400">{ver.label || 'Snapshot'}</span>
                        <span className="text-muted">{new Date(ver.savedAt).toLocaleTimeString()}</span>
                      </div>
                      <p className="text-[11px] text-secondary line-clamp-2">{ver.content}</p>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdate(item.id, { title: ver.title, content: ver.content }, 'Before Restore');
                          onToast('Restored version!', 'success');
                        }}
                        className="w-full py-1 rounded-lg bg-card hover:bg-card-hover text-[11px] font-medium text-emerald-400 flex items-center justify-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore This Version
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
