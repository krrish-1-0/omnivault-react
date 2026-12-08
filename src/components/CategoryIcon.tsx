import {
  BookOpen,
  CheckSquare,
  Code2,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  Presentation,
  Receipt,
  Table,
  Users,
  Wallet,
} from 'lucide-react';

interface CategoryIconProps {
  name: string;
  className?: string;
}

export function CategoryIcon({ name, className = 'w-4 h-4' }: CategoryIconProps) {
  switch (name) {
    case 'table':
      return <Table className={className} />;
    case 'code-2':
      return <Code2 className={className} />;
    case 'check-square':
      return <CheckSquare className={className} />;
    case 'image':
      return <ImageIcon className={className} />;
    case 'presentation':
      return <Presentation className={className} />;
    case 'link':
      return <LinkIcon className={className} />;
    case 'wallet':
      return <Wallet className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'receipt':
      return <Receipt className={className} />;
    case 'book-open':
      return <BookOpen className={className} />;
    default:
      return <FileText className={className} />;
  }
}
