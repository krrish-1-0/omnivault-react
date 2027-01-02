import { useRef, useState } from 'react';
import {
  ArrowRight,
  LayoutTemplate,
  Mic,
  MicOff,
  PenTool,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';

interface QuickCaptureProps {
  onQuickSave: (text: string) => void;
  onOpenSketchpad: () => void;
  onOpenTemplates: () => void;
  onUploadFiles: (files: FileList) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function QuickCapture({
  onQuickSave,
  onOpenSketchpad,
  onOpenTemplates,
  onUploadFiles,
  searchQuery,
  onSearchChange,
  onToast,
}: QuickCaptureProps) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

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
      onToast('Voice dictation is not supported in this browser', 'warning');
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
    onToast('Listening… speak your prompt or note', 'info');
  };

  return (
    <div className="space-y-2.5">
      {/* Mobile Search */}
      <div className="md:hidden relative">
        <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search Drive prompts, notes, tags…"
          aria-label="Search Drive prompts, notes, and tags"
          className="field-input w-full rounded-xl pl-10 pr-9 py-2.5 text-sm"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted p-1"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Prime Quick Capture Bar */}
      <form
        onSubmit={handleSubmit}
        className="bg-surface/90 border border-subtle rounded-2xl shadow-sm hover:border-default focus-within:border-[var(--accent-border)] focus-within:shadow-[0_0_0_3px_var(--accent-soft)] transition"
      >
        <div className="flex items-center gap-2.5 px-3.5 py-2">
          <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-accent flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </span>

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Quick capture a prompt, paste a link, or type - [ ] task… (Enter to auto-save)"
            aria-label="Quick capture a prompt, link, or task"
            className="flex-1 min-w-0 bg-transparent py-1.5 text-[14px] text-primary placeholder:text-muted focus:outline-none"
          />

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={toggleVoice}
              title={listening ? 'Stop dictation' : 'Voice dictation'}
              aria-label={listening ? 'Stop voice dictation' : 'Start voice dictation'}
              className={`btn-ghost p-2 rounded-lg ${
                listening ? 'text-rose-400 bg-rose-500/12' : ''
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Upload files"
              aria-label="Upload files"
              className="btn-ghost p-2 rounded-lg hidden sm:inline-flex"
            >
              <Upload className="w-4 h-4" />
            </button>
            <input
              ref={fileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  onUploadFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />

            <button
              type="button"
              onClick={onOpenSketchpad}
              title="Open sketchpad"
              aria-label="Open sketchpad"
              className="btn-ghost p-2 rounded-lg hidden sm:inline-flex"
            >
              <PenTool className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenTemplates}
              title="Templates"
              aria-label="Browse templates"
              className="btn-ghost p-2 rounded-lg hidden sm:inline-flex"
            >
              <LayoutTemplate className="w-4 h-4" />
            </button>

            <button
              type="submit"
              disabled={!text.trim()}
              className={`ml-1 h-8 px-3.5 rounded-xl text-[12.5px] font-semibold flex items-center gap-1 transition ${
                text.trim()
                  ? 'btn-primary'
                  : 'bg-muted-fill text-muted cursor-not-allowed'
              }`}
            >
              <span>Save</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
