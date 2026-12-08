import {
  Grid,
  HelpCircle,
  List,
  Menu,
  Moon,
  Search,
  Share2,
  Sparkles,
  Sun,
  Upload,
  Wand2,
} from 'lucide-react';
import type { SyncStatus } from '../hooks/useWorkspace';
import type { ViewMode } from '../types/vault';

interface HeaderBarProps {
  syncStatus: SyncStatus;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onAutoArrange: () => void;
  onOpenCommandPalette: () => void;
  onOpenHelp: () => void;
  onOpenShare: () => void;
  onUploadFiles: (files: FileList) => void;
  onToggleMobileMenu: () => void;
}

export function HeaderBar({
  syncStatus,
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  theme,
  onToggleTheme,
  onAutoArrange,
  onOpenCommandPalette,
  onOpenHelp,
  onOpenShare,
  onUploadFiles,
  onToggleMobileMenu,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-sidebar/95 backdrop-blur border-b border-subtle flex items-center gap-2 py-2.5 pl-3 pr-3 sm:pr-5">
      {/* Brand */}
      <div className="flex items-center gap-2.5 min-w-0 lg:w-64 shrink-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="lg:hidden p-2 rounded-lg btn-ghost"
          aria-label="Toggle Menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="w-9 h-9 rounded-xl btn-accent flex items-center justify-center shadow-md shrink-0">
          <Sparkles className="w-5 h-5" />
        </div>
        <div className="leading-tight min-w-0">
          <div className="font-bold text-base tracking-tight truncate">OmniVault</div>
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-medium">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                syncStatus === 'saving' ? 'bg-amber-400' : 'bg-emerald-400 sync-dot'
              }`}
            />
            <span>
              {syncStatus === 'saving'
                ? 'Saving...'
                : syncStatus === 'loading'
                  ? 'Loading...'
                  : 'Auto-Saved'}
            </span>
            <span className="text-muted hidden sm:inline">• Live Cross-Tab</span>
          </div>
        </div>
      </div>

      {/* Global Search */}
      <div className="flex-1 max-w-xl mx-auto hidden md:block">
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Global Search across notes, CSV, tags...   Ctrl+K"
            className="w-full bg-input border border-subtle rounded-xl pl-9 pr-20 py-2 text-sm text-primary placeholder:text-muted focus:outline-none focus:border-cyan-500 transition"
          />
          <button
            type="button"
            onClick={onOpenCommandPalette}
            title="Open Quick Command Palette (Ctrl+K)"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] px-2 py-0.5 rounded-md bg-card border border-subtle text-muted hover:text-primary transition"
          >
            Ctrl K
          </button>
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onAutoArrange}
          title="Re-run smart auto-categorization on all items"
          className="btn-accent px-2.5 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5"
        >
          <Wand2 className="w-4 h-4" />
          <span className="hidden sm:inline">Auto-Arrange</span>
        </button>

        <div className="inline-flex rounded-lg border border-subtle bg-input p-0.5">
          <button
            type="button"
            onClick={() => onViewModeChange('grid')}
            title="Grid View"
            className={`px-2 py-1 rounded-md text-xs font-medium transition ${
              viewMode === 'grid' ? 'bg-cyan-500 text-white' : 'text-muted hover:text-primary'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            title="List View"
            className={`px-2 py-1 rounded-md text-xs font-medium transition ${
              viewMode === 'list' ? 'bg-cyan-500 text-white' : 'text-muted hover:text-primary'
            }`}
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenShare}
          title="Create universal shareable link"
          className="hidden sm:flex px-2.5 py-2 rounded-xl text-xs font-medium btn-ghost items-center gap-1.5"
        >
          <Share2 className="w-4 h-4 text-emerald-400" />
          <span className="hidden lg:inline">Share</span>
        </button>

        <label
          title="Upload any file (CSV, PDF, Images, Code, etc.)"
          className="btn-accent px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          <span className="hidden sm:inline">Upload</span>
          <input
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
        </label>

        <button
          type="button"
          onClick={onOpenHelp}
          title="Quick Start Guide & Shortcuts"
          className="btn-ghost p-2 rounded-xl"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title="Toggle Dark / Light Theme"
          className="btn-ghost p-2 rounded-xl"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
