// Browser-only PDF utilities. No document bytes are sent to a remote service.
export const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_PAGES = 200;
export const MAX_CANVAS_PIXELS = 32 * 1024 * 1024;
const ERROR_CODES = new Set(['NO_FILES', 'FILE_TOO_LARGE', 'INVALID_PDF', 'INVALID_RANGE', 'EMPTY_RESULT', 'PASSWORD_REQUIRED', 'UNAUTHORIZED', 'NOT_IMPLEMENTED', 'LIMIT_EXCEEDED']);

export function fail(code, detail = '') {
  const error = new Error(code);
  error.code = code;
  // Details must describe the operation, never include source text or passwords.
  if (detail) error.detail = detail;
  throw error;
}

export function normalizeError(error, fallback = 'INVALID_PDF') {
  if (ERROR_CODES.has(error?.code)) return error;
  const name = error?.name || '';
  if (/Password|EncryptedPDF/.test(name)) {
    const result = new Error('PASSWORD_REQUIRED');
    result.code = 'PASSWORD_REQUIRED';
    result.detail = 'A valid password is required. Use authorized unlocking before vector editing an encrypted PDF.';
    return result;
  }
  const result = new Error(fallback);
  result.code = fallback;
  return result;
}

export function assertPageCount(count) {
  if (!Number.isInteger(count) || count < 1) fail('EMPTY_RESULT');
  if (count > MAX_PAGES) fail('LIMIT_EXCEEDED', 'The maximum is 200 pages; no pages were silently omitted.');
}

export function inputSize(file) {
  if (file instanceof ArrayBuffer) return file.byteLength;
  if (ArrayBuffer.isView(file)) return file.byteLength;
  if (typeof file?.size === 'number') return file.size;
  fail('INVALID_PDF', 'Expected a File, Blob, ArrayBuffer or typed array.');
}

export async function readBytes(file) {
  if (!file) fail('NO_FILES');
  const size = inputSize(file);
  if (size > MAX_FILE_BYTES) fail('FILE_TOO_LARGE', 'The maximum is 100 MiB per file.');
  if (!size) fail('INVALID_PDF', 'The file is empty.');
  if (file instanceof ArrayBuffer) return new Uint8Array(file.slice(0));
  if (ArrayBuffer.isView(file)) return new Uint8Array(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  return new Uint8Array(await file.arrayBuffer());
}

export function rangeIndices(range, count, defaultAll = true) {
  assertPageCount(count);
  if (range === undefined || range === null || (typeof range === 'string' && !range.trim())) {
    if (!defaultAll) fail('INVALID_RANGE', 'Specify a one-based page range.');
    return Array.from({ length: count }, (_, index) => index);
  }
  const tokens = Array.isArray(range) ? range.map(String) : typeof range === 'string' ? range.split(',') : null;
  if (!tokens?.length) fail('INVALID_RANGE');
  const indices = [];
  const seen = new Set();
  for (const token of tokens) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(token);
    if (!match) fail('INVALID_RANGE', 'Use comma-separated page numbers or inclusive ranges such as 1,3-5.');
    const first = Number(match[1]);
    const last = match[2] ? Number(match[2]) : first;
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last < first || last > count) fail('INVALID_RANGE');
    for (let page = first - 1; page < last; page += 1) {
      if (!seen.has(page)) { seen.add(page); indices.push(page); }
    }
  }
  if (!indices.length) fail('EMPTY_RESULT');
  return indices;
}

export function numeric(value, fallback, { min = -Infinity, max = Infinity, integer = false } = {}) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isFinite(number) || number < min || number > max || (integer && !Number.isInteger(number))) fail('INVALID_RANGE');
  return number;
}

export function filenameStem(file) {
  return (String(file?.name || 'document').replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 90) || 'document');
}

export function makeCanvas(width, height) {
  const w = Math.ceil(width);
  const h = Math.ceil(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > 16384 || h > 16384 || w * h > MAX_CANVAS_PIXELS) fail('LIMIT_EXCEEDED', 'The requested canvas exceeds safe browser rendering limits. Lower the rendering scale.');
  if (typeof document === 'undefined') fail('NOT_IMPLEMENTED', 'This operation requires browser canvas.');
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  if (!canvas.getContext('2d')) fail('NOT_IMPLEMENTED', 'A browser 2D canvas is required.');
  return canvas;
}

export function disposeCanvas(canvas) {
  if (canvas) { canvas.width = 0; canvas.height = 0; }
}

export async function canvasBlob(canvas, type = 'image/png', quality = 0.9) {
  const blob = await new Promise((resolve, reject) => {
    try { canvas.toBlob(resolve, type, quality); } catch (error) { reject(error); }
  });
  if (!blob?.size) fail('EMPTY_RESULT', 'The browser could not encode the image.');
  if (blob.type !== type) fail('NOT_IMPLEMENTED', 'The requested image encoder is unavailable.');
  return blob;
}

export async function renderPage(pdf, index, scale = 1.5) {
  const page = await pdf.getPage(index + 1);
  let canvas;
  try {
    const dimensions = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale });
    canvas = makeCanvas(viewport.width, viewport.height);
    const context = canvas.getContext('2d');
    await page.render({ canvasContext: context, canvas, viewport, background: 'rgb(255,255,255)' }).promise;
    return { page, canvas, viewport, dimensions };
  } catch (error) {
    disposeCanvas(canvas);
    page.cleanup();
    throw error;
  }
}

export function disposeRendered(rendered) {
  disposeCanvas(rendered?.canvas);
  rendered?.page?.cleanup();
}

export async function decodeImage(source) {
  let blob = source;
  if (typeof source === 'string') {
    // Reject network image URLs, SVG and non-image payloads, including malformed data URLs.
    const match = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(source);
    if (!match) fail('INVALID_RANGE', 'Images must be local PNG, JPEG or WebP data URLs.');
    if (match[2].length > Math.ceil(MAX_FILE_BYTES * 4 / 3) + 4096) fail('FILE_TOO_LARGE');
    try {
      const decoded = atob(match[2].replace(/\s/g, ''));
      const bytes = Uint8Array.from(decoded, (character) => character.charCodeAt(0));
      blob = new Blob([bytes], { type: `image/${match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase()}` });
    } catch { fail('INVALID_RANGE', 'Invalid image data URL.'); }
  }
  if (!(blob instanceof Blob)) blob = new Blob([await readBytes(blob)]);
  if (blob.size > MAX_FILE_BYTES) fail('FILE_TOO_LARGE');
  const header = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const png = header[0] === 137 && header[1] === 80 && header[2] === 78 && header[3] === 71;
  const jpeg = header[0] === 255 && header[1] === 216 && header[2] === 255;
  const webp = String.fromCharCode(...header.slice(0, 4)) === 'RIFF' && String.fromCharCode(...header.slice(8, 12)) === 'WEBP';
  if (!png && !jpeg && !webp) fail('INVALID_PDF', 'Only PNG, JPEG and WebP images are supported.');
  const safeBlob = new Blob([blob], { type: png ? 'image/png' : jpeg ? 'image/jpeg' : 'image/webp' });
  let image;
  if (typeof createImageBitmap === 'function') {
    try { image = await createImageBitmap(safeBlob); } catch { /* Fall back to the local HTML image decoder. */ }
  }
  if (!image) {
    if (typeof Image === 'undefined') fail('NOT_IMPLEMENTED', 'A browser image decoder is required.');
    const url = URL.createObjectURL(safeBlob);
    try {
      image = await new Promise((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(normalizeError(null));
        element.src = url;
      });
    } finally { URL.revokeObjectURL(url); }
  }
  const width = image.width || image.naturalWidth;
  const height = image.height || image.naturalHeight;
  if (width < 1 || height < 1 || width > 16384 || height > 16384 || width * height > MAX_CANVAS_PIXELS) {
    image.close?.();
    fail('LIMIT_EXCEEDED', 'Image dimensions exceed the browser canvas limit.');
  }
  return { image, width, height, close: () => image.close?.() };
}

export function colorValue(value, fallback = '#111827') {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return value;
  if (typeof value === 'string' && /^#[0-9a-f]{3}$/i.test(value)) return `#${[...value.slice(1)].map((letter) => letter + letter).join('')}`;
  if (Array.isArray(value) && value.length === 3 && value.every((number) => typeof number === 'number' && number >= 0 && number <= 1)) return `rgb(${value.map((number) => Math.round(number * 255)).join(',')})`;
  fail('INVALID_RANGE', 'Colors must be hexadecimal RGB or an array of three components in 0–1.');
}

export function annotationsFor(annotations, pageCount) {
  if (!Array.isArray(annotations)) fail('INVALID_RANGE', 'Annotations must be an array.');
  const byPage = new Map();
  for (const original of annotations) {
    if (!original || typeof original !== 'object') fail('INVALID_RANGE');
    const page0 = numeric(original.page0 ?? original.page, 0, { min: 0, max: pageCount - 1, integer: true });
    const type = original.type || 'text';
    if (!['text', 'sign', 'image', 'highlight', 'rect', 'redact'].includes(type)) fail('NOT_IMPLEMENTED', 'This annotation type is not implemented.');
    const x = numeric(original.x, 0.1, { min: 0, max: 1 });
    const y = numeric(original.y, 0.1, { min: 0, max: 1 });
    const w = numeric(original.w, Math.min(0.5, 1 - x), { min: 0, max: 1 });
    const h = numeric(original.h, Math.min(0.1, 1 - y), { min: 0, max: 1 });
    if (!w || !h || x + w > 1 + 1e-9 || y + h > 1 + 1e-9) fail('INVALID_RANGE', 'Annotation rectangles must fit inside the visible page.');
    if ((type === 'text' || type === 'sign') && !original.dataUrl && !String(original.text || '').trim()) fail('EMPTY_RESULT', 'A text or signature annotation is empty.');
    if (type === 'image' && !original.dataUrl) fail('EMPTY_RESULT', 'An image annotation requires a data URL.');
    if (original.fontSize !== undefined) numeric(original.fontSize, 16, { min: 1, max: 1000 });
    const bgColor = original.bgColor ? colorValue(original.bgColor, '#ffffff') : null;
    const align = ['auto', 'left', 'center', 'right'].includes(original.align) ? original.align : 'auto';
    const dir = ['auto', 'rtl', 'ltr'].includes(original.dir) ? original.dir : 'auto';
    const fontFamily = ['sans', 'arabic', 'serif', 'mono'].includes(original.fontFamily) ? original.fontFamily : 'sans';
    const annotation = { ...original, page0, type, x, y, w, h, color: colorValue(original.color), bgColor, align, dir, fontFamily };
    if (!byPage.has(page0)) byPage.set(page0, []);
    byPage.get(page0).push(annotation);
  }
  return byPage;
}

export const FONT_STACKS = Object.freeze({
  sans: 'Inter, Cairo, "Noto Sans Devanagari", "Noto Sans SC", sans-serif',
  arabic: 'Cairo, Inter, "Noto Sans Devanagari", "Noto Sans SC", sans-serif',
  serif: 'Georgia, "Times New Roman", Cairo, "Noto Sans Devanagari", "Noto Sans SC", serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Cairo, monospace',
});

// Native browser text shaping is used, including Unicode and RTL scripts.
// Overlong text fails rather than silently clipping glyphs outside the requested box.
export function paintText(context, text, box, fontSize, color, { center = false, align = 'auto', dir = 'auto', fontFamily = 'sans', allowOverflow = false } = {}) {
  const { x, y, w, h } = box;
  context.save();
  try {
    const stack = FONT_STACKS[fontFamily] || FONT_STACKS.sans;
    context.font = `${fontSize}px ${stack}`;
    context.fillStyle = color;
    context.textBaseline = 'top';
    const rtl = dir === 'rtl' ? true : dir === 'ltr' ? false : /[\u0590-\u08ff\ufb1d-\ufeff]/.test(text);
    context.direction = rtl ? 'rtl' : 'ltr';
    const resolvedAlign = center ? 'center' : align === 'auto' ? (rtl ? 'right' : 'left') : align;
    context.textAlign = resolvedAlign;
    const lines = [];
    for (const paragraph of String(text).split(/\r?\n/)) {
      let line = '';
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        if (context.measureText(word).width > w) {
          if (!allowOverflow) fail('INVALID_RANGE', 'Text is wider than its annotation box. Enlarge the box or lower the font size.');
          // Break overlong word cleanly by character when direct-editor auto-wrap is active
          if (line) { lines.push(line); line = ''; }
          let chunk = '';
          for (const ch of [...word]) {
            if (chunk && context.measureText(chunk + ch).width > w) { lines.push(chunk); chunk = ch; }
            else chunk += ch;
          }
          line = chunk;
          continue;
        }
        const candidate = line ? `${line} ${word}` : word;
        if (line && context.measureText(candidate).width > w) { lines.push(line); line = word; }
        else line = candidate;
      }
      lines.push(line);
    }
    const lineHeight = fontSize * 1.25;
    if (!allowOverflow && lines.length * lineHeight > h + 0.5) fail('INVALID_RANGE', 'Text does not fit its annotation box. Enlarge the box or lower the font size.');
    const anchor = resolvedAlign === 'center' ? x + w / 2 : resolvedAlign === 'right' ? x + w : x;
    lines.forEach((line, index) => context.fillText(line, anchor, y + index * lineHeight));
  } finally { context.restore(); }
}

export async function paintAnnotations(canvas, annotations, scale, pageWidth, pageHeight) {
  await document.fonts?.ready;
  const context = canvas.getContext('2d');
  // Apply destructive masks last, independent of annotation order.
  const ordered = [...annotations.filter((a) => a.type !== 'redact'), ...annotations.filter((a) => a.type === 'redact')];
  for (const annotation of ordered) {
    const box = { x: annotation.x * pageWidth * scale, y: annotation.y * pageHeight * scale, w: annotation.w * pageWidth * scale, h: annotation.h * pageHeight * scale };
    context.save();
    try {
      if (annotation.type === 'redact') {
        context.globalAlpha = 1;
        context.fillStyle = '#000000';
        const left = Math.floor(box.x); const top = Math.floor(box.y);
        context.fillRect(left, top, Math.ceil(box.x + box.w) - left, Math.ceil(box.y + box.h) - top);
      } else if (annotation.type === 'highlight') {
        context.fillStyle = annotation.color === '#111827' ? '#ffff00' : annotation.color;
        context.globalAlpha = 0.3;
        context.fillRect(box.x, box.y, box.w, box.h);
      } else if (annotation.type === 'rect') {
        context.strokeStyle = annotation.color;
        context.lineWidth = 1.5 * scale;
        context.strokeRect(box.x, box.y, box.w, box.h);
      } else if (annotation.dataUrl) {
        const decoded = await decodeImage(annotation.dataUrl);
        try {
          const ratio = Math.min(box.w / decoded.width, box.h / decoded.height);
          context.drawImage(decoded.image, box.x, box.y, decoded.width * ratio, decoded.height * ratio);
        } finally { decoded.close(); }
      } else {
        if (annotation.bgColor) {
          context.fillStyle = annotation.bgColor;
          context.fillRect(box.x - 1 * scale, box.y - 1 * scale, box.w + 2 * scale, box.h + 2 * scale);
        }
        paintText(context, String(annotation.text), box, (annotation.fontSize ?? 16) * scale, annotation.color, {
          align: annotation.align || 'auto',
          dir: annotation.dir || 'auto',
          fontFamily: annotation.fontFamily || 'sans',
          allowOverflow: annotation.allowOverflow === true,
        });
      }
    } finally { context.restore(); }
  }
}
