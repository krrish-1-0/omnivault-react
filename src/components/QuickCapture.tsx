import { useRef, useState } from 'react';
import {
  FilePlus,
  LayoutTemplate,
  Mic,
  MicOff,
  PenTool,
  Plus,
  Search,
  Table,
  Zap,
} from 'lucide-react';
import { CATEGORIES } from '../constants/categories';
import type { CategoryId } from '../types/vault';
import { CategoryIcon } from './CategoryIcon';

interface QuickCaptureProps {
  onQuickSave: (text: string) => void;
  onNewNote: () => void;
  onNewCsv: () => void;
  onOpenSketchpad: () => void;
  onOpenTemplates: () => void;
  activeCategoryFilter: CategoryId | 'all';
  onCategoryFilterChange: (cat: CategoryId | 'all') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function QuickCapture({
  onQuickSave,
  onNewNote,
  onNewCsv,
  onOpenSketchpad,
  onOpenTemplates,
  activeCategoryFilter,
  onCategoryFilterChange,
  searchQuery,
  onSearchChange,
  onToast,
}: QuickCaptureProps) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onQuickSave(text.trim());
    setText('');
  };

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRec) {
      onToast('Voice dictation is not supported in this browser.', 'warning');
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setText((prev) => (prev ? `${prev} ${transcript.trim()}` : transcript.trim()));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
    recognitionRef.current = rec;
    setListening(true);
    onToast('Listening... speak your note!', 'info');
  };

  return (
    <section className="border-b border-subtle bg-sidebar/55 px-4 sm:px-6 pt-3 pb-2.5 space-y-2.5">
      {/* Row 1: Quick Capture + Actions */}
      <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-[240px] relative flex items-center">
          <Zap className="w-4 h-4 text-cyan-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Quick Capture: type a note, paste a URL, code, CSV, or - [ ] task... (Enter to auto-save)"
            className="w-full bg-input border border-subtle rounded-xl pl-9 pr-10 py-2.5 text-sm text-primary placeholder:text-muted focus:outline-none focus:border-cyan-500 transition"
          />
          <button
            type="button"
            onClick={toggleVoice}
            title="Voice-to-Text Dictation"
            className={`absolute right-2 p-1.5 rounded-lg transition ${
              listening ? 'bg-rose-500/20 text-rose-400 animate-pulse' : 'text-muted hover:text-primary'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        </div>

        <button
          type="submit"
          className="btn-accent px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Save Note
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onNewNote}
            title="Open blank Rich Markdown Note"
            className="btn-ghost px-2.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5"
          >
            <FilePlus className="w-4 h-4 text-indigo-400" />
            <span className="hidden xl:inline">New Note</span>
          </button>
          <button
            type="button"
            onClick={onNewCsv}
            title="Create blank CSV Spreadsheet"
            className="btn-ghost px-2.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5"
          >
            <Table className="w-4 h-4 text-emerald-400" />
            <span className="hidden xl:inline">New CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenSketchpad}
            title="Draw on Sketchpad"
            className="btn-ghost px-2.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5"
          >
            <PenTool className="w-4 h-4 text-pink-400" />
            <span className="hidden xl:inline">Sketch</span>
          </button>
          <button
            type="button"
            onClick={onOpenTemplates}
            title="Templates Gallery"
            className="btn-ghost px-2.5 py-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5"
          >
            <LayoutTemplate className="w-4 h-4 text-amber-400" />
            <span className="hidden xl:inline">Templates</span>
          </button>
        </div>
      </form>

      {/* Mobile Search */}
      <div className="md:hidden relative">
        <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search notes, CSV, tags..."
          className="w-full bg-input border border-subtle rounded-xl pl-9 pr-3 py-2 text-xs text-primary placeholder:text-muted focus:outline-none focus:border-cyan-500"
        />
      </div>

      {/* Row 2: Full-width Category Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => onCategoryFilterChange('all')}
          className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium border transition ${
            activeCategoryFilter === 'all'
              ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
              : 'bg-card border-subtle text-secondary hover:text-primary'
          }`}
        >
          All Categories
        </button>
        {CATEGORIES.map((cat) => {
          const active = activeCategoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onCategoryFilterChange(active ? 'all' : cat.id)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium border flex items-center gap-1.5 transition ${
                active
                  ? `${cat.bg} ${cat.color} ${cat.border}`
                  : 'bg-card border-subtle text-secondary hover:text-primary'
              }`}
            >
              <CategoryIcon name={cat.iconName} className={`w-3.5 h-3.5 ${cat.color}`} />
              <span>{cat.short}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
