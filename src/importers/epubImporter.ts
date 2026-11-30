import { strFromU8, unzipSync } from 'fflate';

export interface ImportedDocument {
  readonly title: string;
  readonly content: string;
}

function resolveRelativePath(baseDir: string, relativePath: string): string {
  const combined = baseDir ? `${baseDir}/${relativePath}` : relativePath;
  const segments: string[] = [];
  for (const part of combined.split('/')) {
    if (!part || part === '.') {
      continue;
    }
    if (part === '..') {
      segments.pop();
    } else {
      segments.push(part);
    }
  }
  return segments.join('/');
}

function findZipEntry(files: Record<string, Uint8Array>, targetPath: string): Uint8Array | undefined {
  const direct = files[targetPath];
  if (direct) {
    return direct;
  }
  const lower = targetPath.toLowerCase();
  const matchedKey = Object.keys(files).find((key) => key.toLowerCase() === lower);
  return matchedKey ? files[matchedKey] : undefined;
}

function extractTextFromHtml(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const body = doc.body;
  if (!body) {
    return '';
  }
  const removable = body.querySelectorAll('script, style, nav');
  removable.forEach((el) => el.remove());

  const blocks = body.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, blockquote, div');
  if (blocks.length === 0) {
    return (body.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  const paragraphs: string[] = [];
  blocks.forEach((block) => {
    if (block.tagName === 'DIV' && block.querySelector('p, div, h1, h2, h3, li')) {
      return;
    }
    const text = (block.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text.length > 0) {
      paragraphs.push(text);
    }
  });
  return paragraphs.join('\n\n');
}

export async function parseEpubFile(file: File): Promise<ImportedDocument> {
  const buffer = new Uint8Array(await file.arrayBuffer());
  const files = unzipSync(buffer);

  const containerBytes = findZipEntry(files, 'META-INF/container.xml');
  if (!containerBytes) {
    throw new Error('Invalid EPUB: missing META-INF/container.xml');
  }

  const parser = new DOMParser();
  const containerDoc = parser.parseFromString(strFromU8(containerBytes), 'application/xml');
  const rootfile = containerDoc.querySelector('rootfile');
  const opfPath = rootfile?.getAttribute('full-path');
  if (!opfPath) {
    throw new Error('Invalid EPUB: missing OPF rootfile path');
  }

  const opfBytes = findZipEntry(files, opfPath);
  if (!opfBytes) {
    throw new Error('Invalid EPUB: OPF file not found');
  }

  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
  const opfDoc = parser.parseFromString(strFromU8(opfBytes), 'application/xml');

  const titleEl = opfDoc.querySelector('metadata title, dc\\:title, title');
  const fallbackTitle = file.name.replace(/\.epub$/i, '');
  const title = titleEl?.textContent?.trim() || fallbackTitle;

  const manifestMap = new Map<string, string>();
  opfDoc.querySelectorAll('manifest item').forEach((item) => {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    if (id && href) {
      manifestMap.set(id, decodeURIComponent(href));
    }
  });

  const spineItems = Array.from(opfDoc.querySelectorAll('spine itemref'));
  const chapterTexts: string[] = [];

  for (const itemref of spineItems) {
    const idref = itemref.getAttribute('idref');
    if (!idref) {
      continue;
    }
    const href = manifestMap.get(idref);
    if (!href) {
      continue;
    }
    const chapterPath = resolveRelativePath(opfDir, href);
    const chapterBytes = findZipEntry(files, chapterPath);
    if (!chapterBytes) {
      continue;
    }
    const text = extractTextFromHtml(strFromU8(chapterBytes));
    if (text.length > 0) {
      chapterTexts.push(text);
    }
  }

  const content = chapterTexts.join('\n\n').trim();
  if (content.length === 0) {
    throw new Error('Could not extract readable text from EPUB');
  }

  return { title, content };
}
