export function formatRelativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const sec = Math.floor(diff / 1000);
  if (sec < 45) return 'Just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function stripMarkdownPreview(src: string): string {
  if (!src) return '';
  return src
    .replace(/```[\s\S]*?```/g, (block) =>
      block
        .replace(/^```[a-z]*\n?/i, '')
        .replace(/```$/, '')
        .trim()
    )
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*[-*]\s*\[[ xX]\]\s*/gm, '• ')
    .replace(/^\s*>\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractFirstUrl(text: string): string | null {
  const match = (text || '').match(/https?:\/\/[^\s<>"')]+/i);
  return match ? match[0] : null;
}

export function getUrlHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export interface ChecklistLine {
  index: number;
  checked: boolean;
  text: string;
}

export function extractChecklistLines(content: string): ChecklistLine[] {
  return (content || '')
    .split(/\r?\n/)
    .map((line, index) => {
      const m = line.match(/^\s*[-*]\s*\[([ xX])\]\s*(.*)$/);
      if (!m) return null;
      return { index, checked: m[1].toLowerCase() === 'x', text: m[2] };
    })
    .filter((x): x is ChecklistLine => x !== null);
}
