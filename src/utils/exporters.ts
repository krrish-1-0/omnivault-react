import type { VaultFolder, VaultItem, WorkspaceState } from '../types/vault';

export function sanitizeFilename(name: string, ext?: string): string {
  const base =
    String(name || 'omnivault-export')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_\-\s]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 64) || 'omnivault-export';
  return ext ? `${base}.${ext}` : base;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* --------------------------------------------------------------------------
 * CSV Parser & Serializer (RFC-4180)
 * ------------------------------------------------------------------------ */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(field);
        field = '';
      } else if (c === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += c;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function serializeCSV(rows: string[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? '');
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(',')
    )
    .join('\n');
}

/* --------------------------------------------------------------------------
 * Pure-JS PDF 1.4 Generator
 * ------------------------------------------------------------------------ */
function pdfEscape(str: string): string {
  return String(str || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLines(text: string, maxChars: number): string[] {
  const out: string[] = [];
  const paragraphs = String(text || '').split(/\r?\n/);
  for (const para of paragraphs) {
    if (!para.trim()) {
      out.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      if ((current + ' ' + word).trim().length > maxChars) {
        if (current) out.push(current);
        if (word.length > maxChars) {
          for (let i = 0; i < word.length; i += maxChars) {
            out.push(word.slice(i, i + maxChars));
          }
          current = '';
        } else {
          current = word;
        }
      } else {
        current = (current + ' ' + word).trim();
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function extractReadableLines(item: VaultItem): string[] {
  if (item.type === 'csv') {
    const rows = parseCSV(item.content || '');
    return rows.map((r) => r.join('  |  '));
  }
  if (item.content && item.content.trim()) {
    return item.content.split(/\r?\n/);
  }
  return [
    `File Name: ${item.fileName || item.title}`,
    `Category: ${item.category}`,
    `MIME Type: ${item.mimeType || 'text/plain'}`,
    `File Size: ${item.fileSize ? `${(item.fileSize / 1024).toFixed(2)} KB` : 'N/A'}`,
    '',
    '(Binary media/document stored safely in OmniVault.)',
  ];
}

function buildPdfBlob(title: string, metaLine: string, bodyLines: string[]): Blob {
  const wrapped: string[] = [];
  for (const line of bodyLines) {
    wrapped.push(...wrapLines(line, 86));
  }

  const linesPerPage = 44;
  const pages: string[][] = [];
  for (let i = 0; i < wrapped.length; i += linesPerPage) {
    pages.push(wrapped.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push(['(Empty document)']);

  const objects: string[] = [];
  const addObj = (content: string) => {
    objects.push(content);
    return objects.length;
  };

  const catalogId = addObj('');
  const pagesId = addObj('');
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds: number[] = [];
  pages.forEach((pageLines, idx) => {
    const streamCmds: string[] = [
      'BT',
      '/F2 16 Tf',
      '50 752 Td',
      `(${pdfEscape(title.slice(0, 75))}${idx > 0 ? ` (p.${idx + 1})` : ''}) Tj`,
      '/F1 9 Tf',
      '0 -18 Td',
      `(${pdfEscape(metaLine)}) Tj`,
      '0 -22 Td',
      '/F1 11 Tf',
    ];
    for (const l of pageLines) {
      streamCmds.push(`(${pdfEscape(l)}) Tj`);
      streamCmds.push('0 -15 Td');
    }
    streamCmds.push('ET');

    const streamStr = streamCmds.join('\n');
    const contentId = addObj(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  });

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function exportToPDF(item: VaultItem): void {
  const meta = `Category: ${item.category} | Updated: ${new Date(item.updatedAt).toLocaleString()}`;
  const lines = extractReadableLines(item);
  const blob = buildPdfBlob(item.title || 'OmniVault Document', meta, lines);
  triggerDownload(blob, sanitizeFilename(item.title, 'pdf'));
}

/* --------------------------------------------------------------------------
 * Pure-JS Stored ZIP Builder (CRC32) + OOXML PPTX
 * ------------------------------------------------------------------------ */
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function createZipBlob(
  filesMap: Record<string, string | Uint8Array>,
  mimeType = 'application/zip'
): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  let count = 0;

  for (const [name, rawContent] of Object.entries(filesMap)) {
    const nameBytes = encoder.encode(name);
    const dataBytes = typeof rawContent === 'string' ? encoder.encode(rawContent) : rawContent;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + size;
    count++;
  }

  let centralSize = 0;
  for (const cp of centralParts) centralSize += cp.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, count, true);
  ev.setUint16(10, count, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(eocd),
  ];
  return new Blob(blobParts, { type: mimeType });
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const parts = dataUrl.split(',');
  const bstr = atob(parts[1] || '');
  const u8 = new Uint8Array(bstr.length);
  for (let i = 0; i < bstr.length; i++) {
    u8[i] = bstr.charCodeAt(i);
  }
  return u8;
}

export function exportItemsAsZIP(
  items: VaultItem[],
  folders: VaultFolder[],
  zipName = 'OmniVault-Workspace'
): void {
  const folderMap: Record<string, string> = {};
  for (const f of folders) {
    folderMap[f.id] = sanitizeFilename(f.name);
  }

  const files: Record<string, string | Uint8Array> = {};
  const usedNames = new Set<string>();

  for (const item of items) {
    const dir =
      item.folderId && folderMap[item.folderId]
        ? `${folderMap[item.folderId]}/`
        : `${sanitizeFilename(item.category)}/`;
    const ext =
      item.type === 'csv'
        ? 'csv'
        : item.fileName?.includes('.')
          ? item.fileName.split('.').pop() || 'txt'
          : 'md';
    let path = `${dir}${sanitizeFilename(item.title, ext)}`;
    let counter = 2;
    while (usedNames.has(path)) {
      path = `${dir}${sanitizeFilename(item.title)}_${counter++}.${ext}`;
    }
    usedNames.add(path);

    if (item.dataUrl && item.dataUrl.startsWith('data:')) {
      files[path] = dataUrlToBytes(item.dataUrl);
    } else {
      files[path] = item.content || '';
    }
  }

  files['omnivault-manifest.json'] = JSON.stringify(
    { exportedAt: new Date().toISOString(), count: items.length },
    null,
    2
  );

  const blob = createZipBlob(files, 'application/zip');
  triggerDownload(blob, sanitizeFilename(zipName, 'zip'));
}

function buildSlideXml(slideTitle: string, bulletLines: string[], isCover: boolean): string {
  const bgColor = isCover ? '0F172A' : '1E293B';
  const titleColor = 'F8FAFC';
  const bodyColor = isCover ? 'A5B4FC' : 'E2E8F0';
  const paragraphs = bulletLines
    .map(
      (line) => `
      <a:p>
        <a:pPr marL="228600" indent="-228600"><a:buChar char="•"/></a:pPr>
        <a:r>
          <a:rPr lang="en-US" sz="${isCover ? '2000' : '1800'}" dirty="0">
            <a:solidFill><a:srgbClr val="${bodyColor}"/></a:solidFill>
          </a:rPr>
          <a:t>${escapeXml(line)}</a:t>
        </a:r>
      </a:p>`
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="${bgColor}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="457200"/><a:ext cx="10820400" cy="1143000"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:bodyPr/><a:lstStyle/>
          <a:p><a:r><a:rPr lang="en-US" sz="${isCover ? '3600' : '2800'}" b="1" dirty="0"><a:solidFill><a:srgbClr val="${titleColor}"/></a:solidFill></a:rPr><a:t>${escapeXml(slideTitle)}</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Content"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="1752600"/><a:ext cx="10820400" cy="4419600"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:bodyPr wrap="square"/><a:lstStyle/>
          ${paragraphs || '<a:p><a:r><a:t> </a:t></a:r></a:p>'}
        </p:txBody>
      </p:sp>
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

export function exportToPPTX(item: VaultItem): void {
  const lines = extractReadableLines(item).filter((l) => l.trim().length > 0);
  const slidesData: { title: string; bullets: string[]; isCover: boolean }[] = [
    {
      title: item.title || 'OmniVault Presentation',
      bullets: [
        `Category: ${item.category}`,
        `Exported: ${new Date().toLocaleDateString()}`,
        'Generated by OmniVault Universal Workspace',
      ],
      isCover: true,
    },
  ];

  const chunkSize = 7;
  for (let i = 0; i < lines.length; i += chunkSize) {
    slidesData.push({
      title: `${item.title || 'Slide'} — Part ${slidesData.length}`,
      bullets: lines.slice(i, i + chunkSize).map((l) => l.slice(0, 140)),
      isCover: false,
    });
  }

  const files: Record<string, string> = {};
  const slideOverrides = slidesData
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('\n  ');

  files['[Content_Types].xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideOverrides}
</Types>`;

  files['_rels/.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`;

  const sldIdList = slidesData
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join('');

  files['ppt/presentation.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
                xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>${sldIdList}</p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`;

  const presRels = slidesData
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join('\n  ');

  files['ppt/_rels/presentation.xml.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${presRels}
</Relationships>`;

  files['ppt/slideMasters/slideMaster1.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`;

  files['ppt/slideMasters/_rels/slideMaster1.xml.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;

  files['ppt/slideLayouts/slideLayout1.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
             xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
             xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="obj" preserve="1">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sldLayout>`;

  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`;

  files['ppt/theme/theme1.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="OmniVaultTheme">
  <a:themeElements>
    <a:clrScheme name="OmniVault">
      <a:dk1><a:srgbClr val="0F172A"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1E293B"/></a:dk2><a:lt2><a:srgbClr val="F8FAFC"/></a:lt2>
      <a:accent1><a:srgbClr val="6366F1"/></a:accent1><a:accent2><a:srgbClr val="06B6D4"/></a:accent2>
      <a:accent3><a:srgbClr val="10B981"/></a:accent3><a:accent4><a:srgbClr val="F59E0B"/></a:accent4>
      <a:accent5><a:srgbClr val="EC4899"/></a:accent5><a:accent6><a:srgbClr val="8B5CF6"/></a:accent6>
      <a:hlink><a:srgbClr val="38BDF8"/></a:hlink><a:folHlink><a:srgbClr val="A855F7"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="OmniVaultFont">
      <a:majorFont><a:latin typeface="Calibri"/></a:majorFont>
      <a:minorFont><a:latin typeface="Calibri"/></a:minorFont>
    </a:fontScheme>
    <a:fmtScheme name="OmniVaultFmt"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`;

  slidesData.forEach((s, i) => {
    files[`ppt/slides/slide${i + 1}.xml`] = buildSlideXml(s.title, s.bullets, s.isCover);
    files[`ppt/slides/_rels/slide${i + 1}.xml.rels`] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`;
  });

  const blob = createZipBlob(
    files,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  );
  triggerDownload(blob, sanitizeFilename(item.title, 'pptx'));
}

export function exportToCSV(item: VaultItem): void {
  let csv = '';
  if (item.type === 'csv') {
    csv = item.content || '';
  } else {
    const lines = (item.content || '').split(/\r?\n/);
    const rows = [
      ['Line', 'Title', 'Category', 'Content'],
      ...lines.map((l, idx) => [String(idx + 1), item.title, item.category, l]),
    ];
    csv = serializeCSV(rows);
  }
  triggerDownload(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), sanitizeFilename(item.title, 'csv'));
}

export function exportToDOC(item: VaultItem): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(item.title)}</title></head>
<body style="font-family: Calibri, Arial, sans-serif; line-height: 1.6; padding: 24px;">
  <h1>${escapeHtml(item.title)}</h1>
  <p style="color:#64748b;font-size:12px;">Category: ${escapeHtml(item.category)} | Exported: ${new Date().toLocaleString()}</p>
  <hr/>
  <pre style="white-space:pre-wrap;font-family:Calibri,Arial,sans-serif;font-size:14px;">${escapeHtml(item.content || '(Binary or media item)')}</pre>
</body></html>`;
  triggerDownload(new Blob([html], { type: 'application/msword' }), sanitizeFilename(item.title, 'doc'));
}

export function exportToMD(item: VaultItem): void {
  const md = `# ${item.title}\n\n> Category: ${item.category} | Tags: ${item.tags.join(', ') || 'none'}\n\n${item.content || ''}`;
  triggerDownload(new Blob([md], { type: 'text/markdown;charset=utf-8' }), sanitizeFilename(item.title, 'md'));
}

export function exportToTXT(item: VaultItem): void {
  const txt = `${item.title}\n${'='.repeat(Math.min(item.title.length, 60))}\nCategory: ${item.category}\n\n${item.content || ''}`;
  triggerDownload(new Blob([txt], { type: 'text/plain;charset=utf-8' }), sanitizeFilename(item.title, 'txt'));
}

export function exportToJSON(item: VaultItem): void {
  triggerDownload(
    new Blob([JSON.stringify(item, null, 2)], { type: 'application/json' }),
    sanitizeFilename(item.title, 'json')
  );
}

export function exportToHTML(item: VaultItem): void {
  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"/><title>${escapeHtml(item.title)}</title>
<style>body{font-family:Inter,system-ui,sans-serif;max-width:820px;margin:40px auto;padding:24px;background:#0b1322;color:#f8fafc;line-height:1.6}pre{white-space:pre-wrap;background:#131927;padding:16px;border-radius:12px;border:1px solid #334155}</style>
</head><body>
  <h1>${escapeHtml(item.title)}</h1>
  <p style="color:#94a3b8;font-size:13px;">Category: ${escapeHtml(item.category)} • Tags: ${escapeHtml(item.tags.join(', ') || 'none')}</p>
  <pre>${escapeHtml(item.content || '')}</pre>
</body></html>`;
  triggerDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), sanitizeFilename(item.title, 'html'));
}

export function exportOriginal(item: VaultItem): void {
  if (item.dataUrl && item.dataUrl.startsWith('data:')) {
    const bytes = dataUrlToBytes(item.dataUrl);
    const blob = new Blob([new Uint8Array(bytes)], { type: item.mimeType || 'application/octet-stream' });
    triggerDownload(blob, item.fileName || sanitizeFilename(item.title, 'bin'));
    return;
  }
  exportToTXT(item);
}

export function exportWorkspaceBackupJSON(state: WorkspaceState): void {
  const payload = {
    ...state,
    exportedAt: new Date().toISOString(),
  };
  triggerDownload(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    `OmniVault-Backup-${new Date().toISOString().slice(0, 10)}.json`
  );
}
