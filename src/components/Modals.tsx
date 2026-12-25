import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Eraser,
  FileText,
  HelpCircle,
  LayoutTemplate,
  Link2,
  Moon,
  PenTool,
  Search,
  Sun,
  Table,
  Trash2,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { buildTemplates, getCategoryMeta } from '../constants/categories';
import type { TemplateDef, VaultItem } from '../types/vault';
import { encodeShareHash, getVaultKey, getVaultSyncUrl } from '../utils/storage';

/* --------------------------------------------------------------------------
 * 1. Command Palette (Ctrl+K) with full keyboard navigation
 * ------------------------------------------------------------------------ */
interface CommandPaletteProps {
  items: VaultItem[];
  onClose: () => void;
  onOpenItem: (item: VaultItem) => void;
  onNewNote: () => void;
  onNewCsv: () => void;
  onOpenSketchpad: () => void;
  onOpenTemplates: () => void;
  onToggleTheme: () => void;
  onAutoArrange: () => void;
  theme: 'dark' | 'light';
}

export function CommandPaletteModal({
  items,
  onClose,
  onOpenItem,
  onNewNote,
  onNewCsv,
  onOpenSketchpad,
  onOpenTemplates,
  onToggleTheme,
  onAutoArrange,
  theme,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const entries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const actions = [
      {
        id: 'act-note',
        group: 'Actions',
        label: 'New blank note',
        hint: 'Create',
        icon: <FileText className="w-4 h-4 text-muted" />,
        run: onNewNote,
      },
      {
        id: 'act-csv',
        group: 'Actions',
        label: 'New spreadsheet (CSV)',
        hint: 'Create',
        icon: <Table className="w-4 h-4 text-muted" />,
        run: onNewCsv,
      },
      {
        id: 'act-sketch',
        group: 'Actions',
        label: 'Open sketchpad',
        hint: 'Draw',
        icon: <PenTool className="w-4 h-4 text-muted" />,
        run: onOpenSketchpad,
      },
      {
        id: 'act-tpl',
        group: 'Actions',
        label: 'Browse templates',
        hint: 'Gallery',
        icon: <LayoutTemplate className="w-4 h-4 text-muted" />,
        run: onOpenTemplates,
      },
      {
        id: 'act-sort',
        group: 'Actions',
        label: 'Auto-sort all items',
        hint: 'Organize',
        icon: <Wand2 className="w-4 h-4 text-muted" />,
        run: onAutoArrange,
      },
      {
        id: 'act-theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
        hint: 'Appearance',
        icon: theme === 'dark' ? <Sun className="w-4 h-4 text-muted" /> : <Moon className="w-4 h-4 text-muted" />,
        run: onToggleTheme,
      },
    ].filter((a) => !q || a.label.toLowerCase().includes(q));

    const matchedItems = items
      .filter((i) => !i.trashed)
      .filter(
        (i) =>
          !q ||
          i.title.toLowerCase().includes(q) ||
          i.content.toLowerCase().includes(q) ||
          i.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 7)
      .map((it) => {
        const meta = getCategoryMeta(it.category);
        return {
          id: it.id,
          group: 'Items',
          label: it.title,
          hint: meta.short,
          icon: (
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: meta.dot }}
            />
          ),
          run: () => onOpenItem(it),
        };
      });

    return [...actions, ...matchedItems];
  }, [items, query, theme, onNewNote, onNewCsv, onOpenSketchpad, onOpenTemplates, onAutoArrange, onToggleTheme, onOpenItem]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (entries.length ? (i + 1) % entries.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
    } else if (e.key === 'Enter' && entries[activeIndex]) {
      e.preventDefault();
      entries[activeIndex].run();
      onClose();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-elevated border border-default rounded-2xl shadow-modal overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-subtle">
          <Search className="w-4 h-4 text-muted shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to an item or run a command…"
            className="flex-1 bg-transparent text-[14.5px] text-primary placeholder:text-muted focus:outline-none"
          />
          <button type="button" onClick={onClose} className="kbd-cap hover:text-primary">
            Esc
          </button>
        </div>

        <div className="max-h-[54vh] overflow-y-auto p-1.5">
          {entries.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-muted">No matching results.</div>
          ) : (
            entries.map((entry, idx) => {
              const showHeader = idx === 0 || entries[idx - 1].group !== entry.group;
              return (
                <div key={entry.id}>
                  {showHeader && (
                    <div className="px-3 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                      {entry.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      entry.run();
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13.5px] transition text-left ${
                      activeIndex === idx
                        ? 'bg-[var(--accent-soft)] text-primary'
                        : 'text-secondary hover:bg-muted-fill hover:text-primary'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {entry.icon}
                      <span className="truncate font-medium">{entry.label}</span>
                    </span>
                    <span className="text-[11.5px] text-muted shrink-0 ml-3">{entry.hint}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 2. Sketchpad Modal
 * ------------------------------------------------------------------------ */
interface SketchpadModalProps {
  onClose: () => void;
  onSaveSketch: (title: string, dataUrl: string) => void;
}

const SKETCH_COLORS = ['#4c8dff', '#f3f4f6', '#10b981', '#f59e0b', '#ec4899', '#ef4444', '#0f172a'];

export function SketchpadModal({ onClose, onSaveSketch }: SketchpadModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState('#4c8dff');
  const [brushSize, setBrushSize] = useState(4);
  const [eraser, setEraser] = useState(false);
  const [bgLight, setBgLight] = useState(false);
  const [title, setTitle] = useState(
    `Sketch ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
  );
  const historyRef = useRef<ImageData[]>([]);
  const bgColor = bgLight ? '#ffffff' : '#0f131a';

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
  }, [bgColor]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = eraser ? bgColor : color;
    ctx.lineWidth = eraser ? brushSize * 3 : brushSize;
    setDrawing(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawing) return;
    setDrawing(false);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (historyRef.current.length > 25) historyRef.current.shift();
    }
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    historyRef.current.pop();
    ctx.putImageData(historyRef.current[historyRef.current.length - 1], 0, 0);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-surface border border-default rounded-2xl shadow-modal overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-subtle flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <PenTool className="w-4 h-4 text-muted shrink-0" />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="field-input rounded-lg px-2.5 py-1 text-[13.5px] font-medium w-44 sm:w-56"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              {SKETCH_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setColor(c);
                    setEraser(false);
                  }}
                  className={`w-5 h-5 rounded-full border-2 transition ${
                    !eraser && color === c ? 'border-[var(--accent)] scale-110' : 'border-black/20'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <input
              type="range"
              min={2}
              max={18}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-20 accent-[var(--accent)]"
              title="Brush size"
            />

            <button
              type="button"
              onClick={() => setBgLight((v) => !v)}
              className="btn-ghost p-1.5 rounded-lg"
              title="Switch canvas background"
            >
              {bgLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setEraser((v) => !v)}
              className={`btn-ghost p-1.5 rounded-lg ${eraser ? 'is-active' : ''}`}
              title="Eraser"
            >
              <Eraser className="w-4 h-4" />
            </button>

            <button type="button" onClick={handleUndo} className="btn-ghost p-1.5 rounded-lg" title="Undo">
              <Undo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="btn-ghost p-1.5 rounded-lg hover:text-rose-400"
              title="Clear canvas"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (canvasRef.current) {
                  onSaveSketch(title.trim() || 'Sketch', canvasRef.current.toDataURL('image/png'));
                  onClose();
                }
              }}
              className="btn-primary px-3 py-1.5 rounded-lg text-[13px]"
            >
              Save
            </button>

            <button type="button" onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 bg-app flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={920}
            height={500}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="w-full max-h-[65vh] rounded-xl border border-subtle cursor-crosshair touch-none"
          />
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 3. Templates Modal
 * ------------------------------------------------------------------------ */
export function TemplatesModal({
  onClose,
  onUseTemplate,
}: {
  onClose: () => void;
  onUseTemplate: (tpl: TemplateDef) => void;
}) {
  const templates = buildTemplates();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-elevated border border-default rounded-2xl shadow-modal overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-subtle flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-[16px] text-primary">Templates</h2>
            <p className="text-[12.5px] text-muted mt-0.5">Start faster with a ready-made layout.</p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[68vh] overflow-y-auto">
          {templates.map((tpl) => {
            const meta = getCategoryMeta(tpl.category);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  onUseTemplate(tpl);
                  onClose();
                }}
                className="vault-card p-4 text-left space-y-2 flex flex-col cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold text-[14px] text-primary">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: meta.dot }}
                    />
                    {tpl.name}
                  </span>
                  <span className="text-[11px] font-mono text-muted uppercase">{tpl.type}</span>
                </div>
                <p className="text-[12.5px] text-secondary leading-relaxed">{tpl.desc}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 4. Share & Cross-Device Sync Modal
 * ------------------------------------------------------------------------ */
export function ShareModal({
  item,
  onClose,
  onToast,
}: {
  item: VaultItem | null;
  onClose: () => void;
  onToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}) {
  const [copiedTarget, setCopiedTarget] = useState<'item' | 'sync' | null>(null);
  const currentKey = getVaultKey();
  const [customKey, setCustomKey] = useState(currentKey);

  const itemShareUrl = useMemo(() => {
    if (!item) return '';
    const hash = encodeShareHash({
      type: 'omnivault_item',
      item: {
        title: item.title,
        content: item.content,
        type: item.type,
        category: item.category,
        tags: item.tags,
      },
    });
    return `${window.location.origin}${window.location.pathname}#share=${hash}`;
  }, [item]);

  const syncUrl = getVaultSyncUrl(customKey.trim() || 'default');

  const copyText = (text: string, target: 'item' | 'sync') => {
    navigator.clipboard?.writeText(text);
    setCopiedTarget(target);
    onToast(target === 'item' ? 'Share link copied' : 'Sync link copied', 'success');
    setTimeout(() => setCopiedTarget(null), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-elevated border border-default rounded-2xl shadow-modal p-5 space-y-5 animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-[16px] text-primary">
              {item ? 'Share Item & Sync' : 'Cross-Device Sync'}
            </h2>
            <p className="text-[12.5px] text-muted mt-0.5">
              Keep your workspace open on phone, tablet, or desktop.
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        {item && (
          <div className="space-y-2 pb-4 border-b border-subtle">
            <div className="flex items-center gap-2 text-[13px] font-medium text-primary">
              <Link2 className="w-4 h-4 text-accent" />
              Share &ldquo;{item.title}&rdquo;
            </div>
            <p className="text-[12px] text-secondary">
              Anyone with this link imports a copy directly into their OmniVault.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={itemShareUrl}
                className="field-input flex-1 rounded-lg px-3 py-2 text-[12px] font-mono text-secondary"
              />
              <button
                type="button"
                onClick={() => copyText(itemShareUrl, 'item')}
                className="btn-primary px-3 py-2 rounded-lg text-[12.5px] flex items-center gap-1.5 shrink-0"
              >
                {copiedTarget === 'item' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedTarget === 'item' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-[13px] font-medium text-primary">
            <Cloud className="w-4 h-4 text-accent" />
            Cloud Vault Link
          </div>
          <p className="text-[12px] text-secondary leading-relaxed">
            Open this URL on another device to access the same auto-synced workspace.
          </p>
          <div className="flex items-center gap-2">
            <label className="text-[12px] text-muted shrink-0">Vault ID:</label>
            <input
              type="text"
              value={customKey}
              onChange={(e) => setCustomKey(e.target.value.replace(/\s+/g, '-'))}
              placeholder="default"
              className="field-input flex-1 rounded-lg px-2.5 py-1.5 text-[12.5px] font-mono"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={syncUrl}
              className="field-input flex-1 rounded-lg px-3 py-2 text-[12px] font-mono text-secondary"
            />
            <button
              type="button"
              onClick={() => copyText(syncUrl, 'sync')}
              className="btn-secondary px-3 py-2 rounded-lg text-[12.5px] flex items-center gap-1.5 shrink-0"
            >
              {copiedTarget === 'sync' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedTarget === 'sync' ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 5. Help & Shortcuts Modal
 * ------------------------------------------------------------------------ */
export function HelpModal({ onClose }: { onClose: () => void }) {
  const shortcuts = [
    { keys: 'Ctrl + K', desc: 'Open command palette & instant search' },
    { keys: 'Ctrl + \\', desc: 'Show or hide sidebar' },
    { keys: 'Ctrl + S', desc: 'Save version snapshot inside editor' },
    { keys: 'Esc', desc: 'Close any open modal or editor' },
    { keys: 'Drag & Drop', desc: 'Drop any file onto the window to import it' },
    { keys: 'Card → Folder', desc: 'Drag cards onto sidebar folders to organize' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-elevated border border-default rounded-2xl shadow-modal p-5 space-y-4 animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-accent" />
            <h2 className="font-semibold text-[16px] text-primary">Quick Guide</h2>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[13px] text-secondary leading-relaxed">
          Everything saves automatically to this browser and syncs to your cloud vault. Click any card to edit, preview Markdown, manage CSV rows, or export to PDF, PowerPoint, Word, and ZIP.
        </p>

        <div className="divide-y divide-[var(--border-subtle)] border border-subtle rounded-xl overflow-hidden">
          {shortcuts.map((s) => (
            <div key={s.keys} className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-input/60">
              <span className="text-[12.5px] text-secondary">{s.desc}</span>
              <span className="kbd-cap shrink-0">{s.keys}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
