import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eraser,
  FilePlus,
  HelpCircle,
  LayoutTemplate,
  PenTool,
  Search,
  Share2,
  Sun,
  Table,
  Trash2,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { buildTemplates } from '../constants/categories';
import type { TemplateDef, VaultItem } from '../types/vault';
import { encodeShareHash } from '../utils/storage';
import { CategoryIcon } from './CategoryIcon';

/* --------------------------------------------------------------------------
 * 1. Spotlight Command Palette (Ctrl+K)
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
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const activeItems = items.filter((i) => !i.trashed);

  const filteredItems = activeItems
    .filter(
      (i) =>
        i.title.toLowerCase().includes(query.toLowerCase()) ||
        i.content.toLowerCase().includes(query.toLowerCase()) ||
        i.tags.some((t) => t.toLowerCase().includes(query.toLowerCase()))
    )
    .slice(0, 8);

  const actions = [
    { label: 'New Rich Note', icon: <FilePlus className="w-4 h-4 text-indigo-400" />, fn: onNewNote },
    { label: 'New CSV Spreadsheet', icon: <Table className="w-4 h-4 text-emerald-400" />, fn: onNewCsv },
    { label: 'Open Sketchpad', icon: <PenTool className="w-4 h-4 text-pink-400" />, fn: onOpenSketchpad },
    { label: 'Browse Templates', icon: <LayoutTemplate className="w-4 h-4 text-amber-400" />, fn: onOpenTemplates },
    { label: 'Smart Auto-Arrange All', icon: <Wand2 className="w-4 h-4 text-cyan-400" />, fn: onAutoArrange },
    { label: 'Toggle Dark / Light Theme', icon: <Sun className="w-4 h-4 text-amber-300" />, fn: onToggleTheme },
  ].filter((a) => a.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-16 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-sidebar border border-subtle rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-subtle">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
            }}
            placeholder="Search items or run a quick command..."
            className="flex-1 bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
          />
          <button type="button" onClick={onClose} className="text-xs text-muted hover:text-primary">
            Esc
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {actions.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted px-2.5 py-1">
                Quick Actions
              </div>
              {actions.map((act) => (
                <button
                  key={act.label}
                  type="button"
                  onClick={() => {
                    act.fn();
                    onClose();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-secondary hover:bg-card-hover hover:text-primary transition"
                >
                  {act.icon}
                  <span>{act.label}</span>
                </button>
              ))}
            </div>
          )}

          {filteredItems.length > 0 && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted px-2.5 py-1">
                Vault Items
              </div>
              {filteredItems.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => {
                    onOpenItem(it);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm text-secondary hover:bg-card-hover hover:text-primary transition"
                >
                  <span className="truncate font-medium">{it.title}</span>
                  <span className="text-[11px] text-muted shrink-0 ml-2">{it.category}</span>
                </button>
              ))}
            </div>
          )}

          {actions.length === 0 && filteredItems.length === 0 && (
            <div className="text-center text-xs text-muted py-6">No matching commands or items.</div>
          )}
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 2. Built-In Sketchpad Modal (with Undo & Save PNG to Vault)
 * ------------------------------------------------------------------------ */
interface SketchpadModalProps {
  onClose: () => void;
  onSaveSketch: (title: string, dataUrl: string) => void;
}

const SKETCH_COLORS = ['#22d3ee', '#f8fafc', '#818cf8', '#34d399', '#fbbf24', '#fb7185', '#0f172a'];

export function SketchpadModal({ onClose, onSaveSketch }: SketchpadModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState('#22d3ee');
  const [brushSize, setBrushSize] = useState(4);
  const [eraser, setEraser] = useState(false);
  const [title, setTitle] = useState(`Sketch ${new Date().toLocaleTimeString()}`);
  const historyRef = useRef<ImageData[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0b1322';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
  }, []);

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
    ctx.strokeStyle = eraser ? '#0b1322' : color;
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
    const prev = historyRef.current[historyRef.current.length - 1];
    ctx.putImageData(prev, 0, 0);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#0b1322';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onSaveSketch(title.trim() || 'Sketch', canvas.toDataURL('image/png'));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-sidebar border border-subtle rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-subtle flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PenTool className="w-4 h-4 text-pink-400" />
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-input border border-subtle rounded-lg px-2.5 py-1 text-sm font-semibold text-primary focus:outline-none focus:border-cyan-500"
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
                    !eraser && color === c ? 'border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <input
              type="range"
              min={2}
              max={16}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-20 accent-cyan-400"
              title="Brush Size"
            />

            <button
              type="button"
              onClick={() => setEraser((v) => !v)}
              className={`btn-ghost px-2.5 py-1 rounded-lg text-xs flex items-center gap-1 ${
                eraser ? 'border-cyan-500 text-cyan-400' : ''
              }`}
            >
              <Eraser className="w-3.5 h-3.5" /> Eraser
            </button>

            <button
              type="button"
              onClick={handleUndo}
              className="btn-ghost p-1.5 rounded-lg"
              title="Undo Stroke"
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="btn-ghost p-1.5 rounded-lg hover:text-rose-400"
              title="Clear Canvas"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button type="button" onClick={handleSave} className="btn-accent px-3 py-1.5 rounded-lg text-xs">
              Save to Vault
            </button>
            <button type="button" onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 bg-app flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={900}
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
 * 3. Templates Gallery Modal
 * ------------------------------------------------------------------------ */
interface TemplatesModalProps {
  onClose: () => void;
  onUseTemplate: (tpl: TemplateDef) => void;
}

export function TemplatesModal({ onClose, onUseTemplate }: TemplatesModalProps) {
  const templates = buildTemplates();

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-sidebar border border-subtle rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-subtle flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-amber-400" />
            <h2 className="font-bold text-base">Ready-Made Templates Gallery</h2>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[70vh] overflow-y-auto">
          {templates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                onUseTemplate(tpl);
                onClose();
              }}
              className="card-surface rounded-xl p-4 text-left space-y-2 flex flex-col"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CategoryIcon name={tpl.iconName} className="w-4 h-4 text-cyan-400" />
                  <span className="font-bold text-sm text-primary">{tpl.name}</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-input text-muted uppercase">
                  {tpl.type}
                </span>
              </div>
              <p className="text-xs text-secondary">{tpl.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 4. Universal Share Link Modal
 * ------------------------------------------------------------------------ */
interface ShareModalProps {
  item: VaultItem | null;
  onClose: () => void;
  onToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function ShareModal({ item, onClose, onToast }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = (() => {
    if (!item) return window.location.href;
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
  })();

  const copyUrl = () => {
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    onToast('Universal Share Link copied!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-sidebar border border-subtle rounded-2xl shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Share2 className="w-5 h-5 text-emerald-400" />
            <h2 className="font-bold text-base">Universal Shareable Link</h2>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-secondary leading-relaxed">
          {item
            ? `Anyone who opens this link will automatically import "${item.title}" directly into their OmniVault workspace — no server required.`
            : 'Open any item first to generate a direct item share link, or copy the workspace URL below.'}
        </p>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            className="flex-1 bg-input border border-subtle rounded-xl px-3 py-2 text-xs text-secondary font-mono focus:outline-none"
          />
          <button
            type="button"
            onClick={copyUrl}
            className="btn-accent px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
 * 5. Help & Shortcuts Guide Modal
 * ------------------------------------------------------------------------ */
export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-sidebar border border-subtle rounded-2xl shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-cyan-400" />
            <h2 className="font-bold text-base">OmniVault React — Quick Guide</h2>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost p-1.5 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-secondary leading-relaxed">
          <div className="p-3 rounded-xl bg-input border border-subtle">
            <strong className="text-primary">100% Auto-Save & Auto-Update:</strong> Every note, CSV cell,
            checklist toggle, folder, and sketch saves immediately to IndexedDB and syncs live across
            all open browser tabs.
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-xl bg-card border border-subtle">
              <div className="font-semibold text-primary">Ctrl + K</div>
              <div>Open Command Palette</div>
            </div>
            <div className="p-2.5 rounded-xl bg-card border border-subtle">
              <div className="font-semibold text-primary">Drag & Drop Files</div>
              <div>Drop any file anywhere to auto-sort</div>
            </div>
            <div className="p-2.5 rounded-xl bg-card border border-subtle">
              <div className="font-semibold text-primary">Drag Cards → Folders</div>
              <div>Organize items onto sidebar folders</div>
            </div>
            <div className="p-2.5 rounded-xl bg-card border border-subtle">
              <div className="font-semibold text-primary">10 Export Formats</div>
              <div>PDF, PPTX, CSV, DOC, MD, HTML, ZIP</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
