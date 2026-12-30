export type CategoryId =
  | 'Documents & Notes'
  | 'Spreadsheets & Data'
  | 'Code & Scripts'
  | 'Tasks & Plans'
  | 'Media & Images'
  | 'PDFs & Slides'
  | 'Links & Bookmarks'
  | 'Finance & Records';

export type ItemType = 'note' | 'csv' | 'code' | 'link' | 'file' | 'image' | 'pdf';

export type ViewMode = 'grid' | 'list';
export type SortBy = 'updated' | 'created' | 'title' | 'size';
export type ActiveNav =
  | 'all'
  | 'recent'
  | 'starred'
  | 'pinned'
  | 'board'
  | 'insights'
  | 'trash'
  | `folder:${string}`
  | `category:${CategoryId}`;

export interface ItemVersion {
  id: string;
  savedAt: number;
  title: string;
  content: string;
  label?: string;
}

export interface VaultItem {
  id: string;
  title: string;
  content: string;
  type: ItemType;
  category: CategoryId;
  folderId: string | null;
  tags: string[];
  starred: boolean;
  pinned: boolean;
  trashed: boolean;
  trashedAt?: number;
  mimeType?: string;
  fileName?: string;
  fileSize?: number;
  dataUrl?: string;
  versions: ItemVersion[];
  createdAt: number;
  updatedAt: number;
}

export interface VaultFolder {
  id: string;
  name: string;
  color: string;
  icon?: string;
  parentId?: string | null;
  createdAt: number;
  updatedAt?: number;
}

export interface WorkspacePreferences {
  theme: 'dark' | 'light';
  viewMode: ViewMode;
  sortBy: SortBy;
  activeNav: ActiveNav;
}

export interface WorkspaceState {
  version: 4;
  items: VaultItem[];
  folders: VaultFolder[];
  prefs: WorkspacePreferences;
  deletedItemIds?: Record<string, number>;
  deletedFolderIds?: Record<string, number>;
  lastSyncedAt: number;
}

export interface CategoryMeta {
  id: CategoryId;
  short: string;
  iconName: string;
  color: string;
  bg: string;
  border: string;
  bar: string;
  stripe: string;
}

export interface TemplateDef {
  id: string;
  name: string;
  desc: string;
  iconName: string;
  type: ItemType;
  category: CategoryId;
  tags: string[];
  content: string;
}
