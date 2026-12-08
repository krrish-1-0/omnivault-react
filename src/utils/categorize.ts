import type { CategoryId, ItemType } from '../types/vault';

export function autoCategorize(
  title: string,
  content: string,
  mimeType?: string,
  fileName?: string
): CategoryId {
  const combined = `${title || ''} ${fileName || ''} ${content || ''}`.toLowerCase();
  const ext = ((fileName || title || '').match(/\.([a-z0-9]+)$/i) || ['', ''])[1].toLowerCase();
  const mime = (mimeType || '').toLowerCase();

  if (
    mime.startsWith('image/') ||
    mime.startsWith('audio/') ||
    mime.startsWith('video/') ||
    ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'mp3', 'wav', 'mp4', 'mov'].includes(ext)
  ) {
    return 'Media & Images';
  }
  if (mime === 'application/pdf' || ['pdf', 'ppt', 'pptx', 'key'].includes(ext)) {
    return 'PDFs & Slides';
  }
  if (mime.includes('csv') || ['csv', 'tsv', 'xlsx', 'xls', 'ods'].includes(ext)) {
    return 'Spreadsheets & Data';
  }
  if (
    [
      'js', 'ts', 'tsx', 'jsx', 'py', 'java', 'cpp', 'c', 'cs', 'go', 'rs',
      'html', 'css', 'sql', 'sh', 'json', 'yml', 'yaml', 'xml', 'php', 'rb',
    ].includes(ext)
  ) {
    return 'Code & Scripts';
  }
  if (/(https?:\/\/[^\s]+)/i.test(combined) && (content || '').trim().length < 280) {
    return 'Links & Bookmarks';
  }
  if (
    /(function\s+\w+|const\s+\w+\s*=|import\s+.+from|def\s+\w+\(|select\s+.+from|<html>|<script|console\.log|class\s+\w+\s*\{)/i.test(
      combined
    )
  ) {
    return 'Code & Scripts';
  }
  if (
    /(invoice|budget|expense|salary|revenue|profit|tax|receipt|payment|\$\d+|₹\d+|€\d+|total\s*cost|balance)/i.test(
      combined
    )
  ) {
    return 'Finance & Records';
  }
  if (
    /(\[\s?\]|\[x\]|\btodo\b|\btask\b|\bchecklist\b|\bdeadline\b|\broadmap\b|\bmilestone\b|\bplan\b|\bmeeting\b|\bagenda\b)/i.test(
      combined
    )
  ) {
    return 'Tasks & Plans';
  }

  const lines = (content || '').trim().split(/\r?\n/);
  if (lines.length >= 2 && lines[0].includes(',') && lines[1].includes(',')) {
    const c0 = lines[0].split(',').length;
    const c1 = lines[1].split(',').length;
    if (c0 >= 2 && c0 === c1) return 'Spreadsheets & Data';
  }

  if (/(slide|deck|presentation|pitch|pdf)/i.test(combined)) {
    return 'PDFs & Slides';
  }
  return 'Documents & Notes';
}

export function inferItemType(
  title: string,
  content: string,
  mimeType?: string,
  fileName?: string
): ItemType {
  const mime = (mimeType || '').toLowerCase();
  const ext = ((fileName || title || '').match(/\.([a-z0-9]+)$/i) || ['', ''])[1].toLowerCase();
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
    return 'image';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (mime.includes('csv') || ext === 'csv' || ext === 'tsv') {
    return 'csv';
  }
  const cat = autoCategorize(title, content, mimeType, fileName);
  if (cat === 'Spreadsheets & Data') return 'csv';
  if (cat === 'Code & Scripts') return 'code';
  if (cat === 'Links & Bookmarks') return 'link';
  if (mime || fileName) return 'file';
  return 'note';
}

export function deriveTitleFromText(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return 'Untitled Note';
  const first = lines[0].replace(/^#+\s*/, '').replace(/^[-*]\s*(\[[ xX]\]\s*)?/, '');
  return first.slice(0, 60) || 'Untitled Note';
}
