import type { CategoryId, CategoryMeta, TemplateDef } from '../types/vault';

export interface CleanCategoryMeta extends CategoryMeta {
  dot: string;
}

export const CATEGORIES: CleanCategoryMeta[] = [
  {
    id: 'Documents & Notes',
    short: 'Notes',
    iconName: 'file-text',
    color: 'text-[#6366f1]',
    bg: 'bg-[#6366f1]/12',
    border: 'border-[#6366f1]/25',
    bar: 'bg-[#6366f1]',
    stripe: 'bg-[#6366f1]',
    dot: '#6366f1',
  },
  {
    id: 'Spreadsheets & Data',
    short: 'Data',
    iconName: 'table',
    color: 'text-[#10b981]',
    bg: 'bg-[#10b981]/12',
    border: 'border-[#10b981]/25',
    bar: 'bg-[#10b981]',
    stripe: 'bg-[#10b981]',
    dot: '#10b981',
  },
  {
    id: 'Tasks & Plans',
    short: 'Tasks',
    iconName: 'check-square',
    color: 'text-[#f59e0b]',
    bg: 'bg-[#f59e0b]/12',
    border: 'border-[#f59e0b]/25',
    bar: 'bg-[#f59e0b]',
    stripe: 'bg-[#f59e0b]',
    dot: '#f59e0b',
  },
  {
    id: 'Code & Scripts',
    short: 'Code',
    iconName: 'code-2',
    color: 'text-[#3b82f6]',
    bg: 'bg-[#3b82f6]/12',
    border: 'border-[#3b82f6]/25',
    bar: 'bg-[#3b82f6]',
    stripe: 'bg-[#3b82f6]',
    dot: '#3b82f6',
  },
  {
    id: 'Media & Images',
    short: 'Media',
    iconName: 'image',
    color: 'text-[#ec4899]',
    bg: 'bg-[#ec4899]/12',
    border: 'border-[#ec4899]/25',
    bar: 'bg-[#ec4899]',
    stripe: 'bg-[#ec4899]',
    dot: '#ec4899',
  },
  {
    id: 'PDFs & Slides',
    short: 'PDF & Slides',
    iconName: 'presentation',
    color: 'text-[#ef4444]',
    bg: 'bg-[#ef4444]/12',
    border: 'border-[#ef4444]/25',
    bar: 'bg-[#ef4444]',
    stripe: 'bg-[#ef4444]',
    dot: '#ef4444',
  },
  {
    id: 'Links & Bookmarks',
    short: 'Links',
    iconName: 'link',
    color: 'text-[#0ea5e9]',
    bg: 'bg-[#0ea5e9]/12',
    border: 'border-[#0ea5e9]/25',
    bar: 'bg-[#0ea5e9]',
    stripe: 'bg-[#0ea5e9]',
    dot: '#0ea5e9',
  },
  {
    id: 'Finance & Records',
    short: 'Finance',
    iconName: 'wallet',
    color: 'text-[#14b8a6]',
    bg: 'bg-[#14b8a6]/12',
    border: 'border-[#14b8a6]/25',
    bar: 'bg-[#14b8a6]',
    stripe: 'bg-[#14b8a6]',
    dot: '#14b8a6',
  },
];

export function getCategoryMeta(catId: CategoryId): CleanCategoryMeta {
  return CATEGORIES.find((c) => c.id === catId) || CATEGORIES[0];
}

export const FOLDER_COLORS = [
  '#4c8dff',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#64748b',
];

export function buildTemplates(): TemplateDef[] {
  const today = new Date().toLocaleDateString();
  return [
    {
      id: 'meeting-notes',
      name: 'Meeting Notes',
      desc: 'Clean agenda, key decisions, and trackable action items.',
      iconName: 'users',
      type: 'note',
      category: 'Tasks & Plans',
      tags: ['meeting', 'notes'],
      content: `# Team Meeting Notes\n\n**Date:** ${today}\n**Attendees:** \n\n## Agenda\n- Project status update\n- Blockers & next milestones\n\n## Key Decisions\n- \n\n## Action Items\n- [ ] Share summary link with team\n- [ ] Export action plan as PDF`,
    },
    {
      id: 'monthly-budget',
      name: 'Monthly Budget Table',
      desc: 'Editable spreadsheet for income, expenses, and savings.',
      iconName: 'wallet',
      type: 'csv',
      category: 'Finance & Records',
      tags: ['budget', 'finance'],
      content: `Category,Planned,Actual,Difference,Status\nHousing,1200,1200,0,Paid\nGroceries,450,410,40,Under\nUtilities,180,195,-15,Over\nSavings,600,600,0,Done`,
    },
    {
      id: 'project-checklist',
      name: 'Project Checklist',
      desc: 'Track deliverables with interactive checkboxes right on the card.',
      iconName: 'check-square',
      type: 'note',
      category: 'Tasks & Plans',
      tags: ['checklist', 'project'],
      content: `# Project Launch Checklist\n\n- [x] Define scope and goals\n- [ ] Gather documents and CSV datasets\n- [ ] Review final deliverables\n- [ ] Export backup ZIP & share link`,
    },
    {
      id: 'pitch-deck',
      name: 'Presentation Outline',
      desc: 'Slide-ready bullets — export directly to PowerPoint (PPTX).',
      iconName: 'presentation',
      type: 'note',
      category: 'PDFs & Slides',
      tags: ['slides', 'pitch'],
      content: `# Product Pitch Deck\n\n## Problem\nTeams lose important notes, files, and tables across scattered apps.\n\n## Solution\nOmniVault organizes every note, CSV, link, and file in one calm workspace.\n\n## Why It Works\n- Instant local & cloud auto-save\n- One-click export to PDF, PPTX, CSV, and Word\n- Shareable links with zero setup`,
    },
    {
      id: 'invoice-record',
      name: 'Invoice Record',
      desc: 'Simple billing sheet ready to export as a clean PDF.',
      iconName: 'receipt',
      type: 'note',
      category: 'Finance & Records',
      tags: ['invoice', 'billing'],
      content: `# Invoice #1001\n\n**Date:** ${today}\n**Client:** [Client Name]\n\n## Line Items\n- Design & Setup — $500\n- Development & Testing — $900\n\n**Total Due:** $1,400`,
    },
    {
      id: 'daily-journal',
      name: 'Daily Journal',
      desc: 'Focused reflection with top priorities and open notes.',
      iconName: 'book-open',
      type: 'note',
      category: 'Documents & Notes',
      tags: ['journal', 'daily'],
      content: `# Daily Reflection — ${today}\n\n## Top 3 Priorities\n- [ ] \n- [ ] \n- [ ] \n\n## Notes & Ideas\nWrite freely — everything saves automatically as you type.`,
    },
  ];
}
