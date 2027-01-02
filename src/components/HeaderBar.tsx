import { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  Cloud,
  CloudOff,
  FileText,
  Grid2x2,
  LayoutTemplate,
  List,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Plus,
  RefreshCw,
  Search,
  Table,
  Upload,
  X,
} from 'lucide-react';
import type { ViewMode } from '../types/vault';
import type { SyncStatus } from '../hooks/useWorkspace';

interface HeaderBarProps {
  viewTitle: string;
  itemCount?: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  showViewToggle: boolean;
  syncStatus: SyncStatus;
  onSyncNow: () => void;
  onOpenCommandPalette: () => void;
  onNewNote: () => void;
  onNewChecklist: () => void;
  onNewCsv: () => void;
  onOpenSketchpad: () => void;
  onOpenTemplates: () => void;
  onUploadFiles: (files: FileList) => void;
  onToggleMobileMenu: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebarCollapsed: () => void;
}

export function HeaderBar({
  viewTitle,
  itemCount,
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  showViewToggle,
  syncStatus,
  onSyncNow,
  onOpenCommandPalette,
  onNewNote,
  onNewChecklist,
  onNewCsv,
  onOpenSketchpad,
  onOpenTemplates,
  onUploadFiles,
  onToggleMobileMenu,
  sidebarCollapsed,
  onToggleSidebarCollapsed,
}: HeaderBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const syncPillTone =
    syncStatus === 'error'
      ? 'border-rose-500/40 bg-rose-500/12 text-rose-400'
      : syncStatus === 'offline'
        ? 'border-slate-500/35 bg-slate-500/12 text-slate-300'
        : syncStatus === 'saving' || syncStatus === 'loading'
          ? 'border-amber-500/35 bg-amber-500/12 text-amber-300'
          : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400';

  const syncPillText =
    syncStatus === 'saving'
      ? 'Saving…'
      : syncStatus === 'loading'
        ? 'Syncing…'
        : syncStatus === 'error'
          ? 'Retry Sync'
          : syncStatus === 'offline'
            ? 'Offline'
            : 'Saved';

  return (
    <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 bg-header backdrop-blur-md border-b border-subtle flex items-center justify-between gap-3 shrink-0">
      {/* Left: View Title */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="lg:hidden btn-ghost p-2 -ml-2 rounded-lg"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebarCollapsed}
          title={sidebarCollapsed ? 'Show sidebar (Ctrl+\\)' : 'Hide sidebar (Ctrl+\\)'}
          aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
          className="hidden lg:inline-flex btn-ghost p-1.5 -ml-1.5 rounded-lg"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        <h1 className="text-[16px] sm:text-[17px] font-semibold tracking-tight text-primary truncate">
          {viewTitle}
        </h1>

        {itemCount !== undefined && (
          <span className="text-xs font-medium text-muted bg-muted-fill px-2 py-0.5 rounded-full tabular-nums shrink-0">
            {itemCount}
          </span>
        )}
      </div>

      {/* Center: Global Search */}
      <div className="hidden md:flex flex-1 max-w-md mx-4">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                if (searchQuery) onSearchChange('');
                else searchInputRef.current?.blur();
              }
            }}
            placeholder="Search Drive prompts, notes, tags… (press /)"
            aria-label="Search Drive prompts, notes, and tags"
            className="field-input w-full rounded-lg pl-9 pr-16 py-1.5 text-[13.5px]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-primary p-0.5"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              title="Open Command Palette (Ctrl+K)"
              className="absolute right-2 top-1/2 -translate-y-1/2 kbd-cap hover:text-primary transition"
            >
              Ctrl K
            </button>
          )}
        </div>
      </div>

      {/* Right: Hub Link + Cloudflare Status Pill + View Switch + New Menu */}
      <div className="flex items-center gap-2 shrink-0">
        <a
          href="https://my-website-profiles.vercel.app"
          title="Return to Profiles Hub"
          aria-label="Return to Profiles Hub"
          className="btn-ghost inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[12px] font-medium"
        >
          ← <span className="hidden xl:inline">Hub</span>
        </a>
        <button
          type="button"
          onClick={onSyncNow}
          disabled={syncStatus === 'saving' || syncStatus === 'loading'}
          title="Click to sync with Cloudflare KV now"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[12px] font-medium transition hover:opacity-90 disabled:opacity-70 ${syncPillTone}`}
        >
          {syncStatus === 'saving' || syncStatus === 'loading' ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : syncStatus === 'error' || syncStatus === 'offline' ? (
            <CloudOff className="w-3.5 h-3.5" />
          ) : (
            <Cloud className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">{syncPillText}</span>
        </button>

        {showViewToggle && (
          <div className="hidden sm:inline-flex items-center rounded-lg bg-input border border-subtle p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              title="Grid view"
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`p-1.5 rounded-md transition ${
                viewMode === 'grid'
                  ? 'bg-surface text-primary shadow-sm'
                  : 'text-muted hover:text-primary'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              title="List view"
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`p-1.5 rounded-md transition ${
                viewMode === 'list'
                  ? 'bg-surface text-primary shadow-sm'
                  : 'text-muted hover:text-primary'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="relative" ref={menuRef}>
          <div className="inline-flex items-center rounded-lg overflow-hidden shadow-sm">
            <button
              type="button"
              onClick={onNewNote}
              className="btn-primary h-8.5 pl-3 pr-2.5 rounded-none text-[13px] flex items-center gap-1.5 border-r border-white/15"
            >
              <Plus className="w-4 h-4" />
              <span>New</span>
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More create options"
              className="btn-primary h-8.5 px-2 rounded-none flex items-center justify-center"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl bg-elevated border border-default shadow-popover p-1.5 z-50 animate-scale-in">
              <button
                type="button"
                onClick={() => {
                  onNewNote();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <FileText className="w-4 h-4 text-muted" />
                <span>Blank prompt / note</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNewChecklist();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <CheckSquare className="w-4 h-4 text-muted" />
                <span>Checklist</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNewCsv();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <Table className="w-4 h-4 text-muted" />
                <span>Spreadsheet (CSV)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSketchpad();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <PenTool className="w-4 h-4 text-muted" />
                <span>Sketchpad</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenTemplates();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <LayoutTemplate className="w-4 h-4 text-muted" />
                <span>From template…</span>
              </button>
              <div className="my-1 border-t border-subtle" />
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-primary hover:bg-muted-fill transition text-left"
              >
                <Upload className="w-4 h-4 text-muted" />
                <span>Upload file…</span>
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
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
        </div>
      </div>
    </header>
  );
}
