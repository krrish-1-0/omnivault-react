import {
  BookOpen,
  Briefcase,
  CheckSquare,
  Code2,
  FileText,
  Folder,
  FolderOpen,
  Globe,
  Image,
  Lightbulb,
  Rocket,
  Star,
  Video,
  Wallet,
} from 'lucide-react';

export interface FolderIconOption {
  id: string;
  label: string;
}

export const FOLDER_ICON_OPTIONS: FolderIconOption[] = [
  { id: 'video', label: 'Video Prompts' },
  { id: 'book', label: 'Learning' },
  { id: 'lightbulb', label: 'AI Prompts' },
  { id: 'folder', label: 'Folder' },
  { id: 'briefcase', label: 'Work' },
  { id: 'file', label: 'Notes' },
  { id: 'check', label: 'Tasks' },
  { id: 'wallet', label: 'Finance' },
  { id: 'code', label: 'Code' },
  { id: 'image', label: 'Media' },
  { id: 'globe', label: 'Links' },
  { id: 'rocket', label: 'Projects' },
  { id: 'star', label: 'Favorites' },
];

interface FolderIconProps {
  name?: string;
  className?: string;
  open?: boolean;
  filled?: boolean;
}

export function FolderIcon({
  name = 'folder',
  className = 'w-5 h-5',
  open = false,
  filled = false,
}: FolderIconProps) {
  if (open && (!name || name === 'folder')) {
    return <FolderOpen className={className} />;
  }
  const fillProps = filled ? { fill: 'currentColor', fillOpacity: 0.22 } : {};
  switch (name) {
    case 'video':
      return <Video className={className} {...fillProps} />;
    case 'briefcase':
      return <Briefcase className={className} {...fillProps} />;
    case 'file':
      return <FileText className={className} {...fillProps} />;
    case 'check':
      return <CheckSquare className={className} />;
    case 'wallet':
      return <Wallet className={className} {...fillProps} />;
    case 'code':
      return <Code2 className={className} />;
    case 'book':
      return <BookOpen className={className} {...fillProps} />;
    case 'lightbulb':
      return <Lightbulb className={className} {...fillProps} />;
    case 'image':
      return <Image className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'rocket':
      return <Rocket className={className} />;
    case 'star':
      return <Star className={className} />;
    default:
      return <Folder className={className} {...fillProps} />;
  }
}
