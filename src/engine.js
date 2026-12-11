import {
  PDFDocument, EncryptedPDFError, degrees, PDFName, PDFDict, PDFRef, PDFNumber, PDFTextField, PDFCheckBox, PDFDropdown,
  PDFOptionList, PDFRadioGroup, PDFButton, PDFSignature, drawImage,
} from 'pdf-lib';
import JSZip from 'jszip';
import {
  MAX_PAGES, assertPageCount, readBytes, inputSize, fail, normalizeError,
  rangeIndices, numeric, filenameStem, makeCanvas, disposeCanvas, canvasBlob,
  renderPage, disposeRendered, decodeImage, annotationsFor, paintAnnotations,
  paintText, colorValue,
} from './helpers.js';

/** Only implemented tools are included. Password encryption is deliberately absent. */
export const supportedToolIds = Object.freeze([
  'merge-pdf', 'split-pdf', 'extract-pages', 'delete-pages', 'organize-pdf',
  'rotate-pdf', 'images-to-pdf', 'pdf-to-images', 'extract-images', 'extract-text',
  'compress-pdf', 'edit-pdf', 'add-text', 'sign-pdf', 'fill-forms', 'redact-pdf',
  'watermark-pdf', 'page-numbers', 'metadata-pdf', 'flatten-pdf', 'crop-pdf',
  'insert-blank', 'repair-pdf', 'unlock-pdf', 'compare-pdf', 'pdf-to-markdown', 'ocr-pdf',
]);

let pdfjsPromise;
async function pdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([library, worker]) => {
      library.GlobalWorkerOptions.workerSrc = worker.default;
      return library;
    }).catch((error) => { pdfjsPromise = undefined; throw error; });
  }
  return pdfjsPromise;
}

/**
 * Returns a PDF.js PDFDocumentProxy, not a pdf-lib document.
 * The caller owns it and MUST await document.destroy() after use.
 */
export async function loadPdf(file, password) {
  let task;
  try {
    const bytes = await readBytes(file);
    const library = await pdfjs();
    task = library.getDocument({
      data: bytes, password, verbosity: 0, isEvalSupported: false,
      useSystemFonts: true, enableXfa: false,
      // Optional static resources must be served from the same origin, never a CDN.
      cMapUrl: '/pdfjs/cmaps/', cMapPacked: true,
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      wasmUrl: '/pdfjs/wasm/',
    });
    const document = await task.promise;
    assertPageCount(document.numPages);
    if (document.isPureXfa) fail('NOT_IMPLEMENTED', 'XFA forms are not supported. Use a static PDF or AcroForm.');
    return document;
  } catch (error) {
    if (task) await task.destroy().catch(() => {});
    throw normalizeError(error);
  }
}

async function editablePdf(file) {
  try {
    const bytes = await readBytes(file);
    // Never ignoreEncryption: pdf-lib cannot decrypt encrypted PDF documents.
    const document = await PDFDocument.load(bytes, { updateMetadata: false });
    assertPageCount(document.getPageCount());
    return document;
  } catch (error) {
    // pdf-lib's transpiled Error subclass may lose its prototype; compare only
    // the library's fixed, non-document-specific message in that case.
    if (error instanceof EncryptedPDFError || error?.message === new EncryptedPDFError().message) fail('PASSWORD_REQUIRED', 'Unlock the PDF with its valid password and explicit authorization before vector editing.');
    throw normalizeError(error);
  }
}

async function newPdf() { return PDFDocument.create({ updateMetadata: false }); }

function progressReporter(callback) {
  let previous = 0;
  return (value) => {
    const next = Math.max(previous, Math.min(1, Number(value) || 0));
    previous = next;
    // UI callback exceptions must not abort processing or leak document data.
    try { callback(next); } catch { /* No logging of source files or private data. */ }
  };
}

async function pdfResult(document, filename, stats = {}) {
  assertPageCount(document.getPageCount());
  const bytes = await document.save({ updateFieldAppearances: false });
  if (!bytes.length) fail('EMPTY_RESULT');
  const blob = new Blob([bytes], { type: 'application/pdf' });
  return { blob, filename, stats: { ...stats, pages: document.getPageCount(), outputBytes: blob.size } };
}

function textResult(text, filename, stats = {}, markdown = false) {
  if (!text.trim()) fail('EMPTY_RESULT');
  const blob = new Blob([text], { type: markdown ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8' });
  return { blob, filename, text, stats: { ...stats, outputBytes: blob.size } };
}

async function zipResult(zip, filename, stats = {}) {
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  return { blob, filename, stats: { ...stats, outputBytes: blob.size } };
}

/** Thumbnails use object URLs; release them on reset/unmount via revokePreviews. */
export async function previewPages(file, { scale = 0.8, password, onPage } = {}) {
  const actualScale = numeric(scale, 0.8, { min: 0.1, max: 4 });
  const document = await loadPdf(file, password);
  const previews = [];
  try {
    for (let page = 0; page < document.numPages; page += 1) {
      const rendered = await renderPage(document, page, actualScale);
      try {
        const blob = await canvasBlob(rendered.canvas);
        const item = {
          page,
          url: URL.createObjectURL(blob),
          width: rendered.canvas.width,
          height: rendered.canvas.height,
          pdfWidth: rendered.dimensions.width,
          pdfHeight: rendered.dimensions.height,
        };
        previews.push(item);
        try { onPage?.(item, document.numPages); } catch { /* ignore UI callback errors */ }
      } finally { disposeRendered(rendered); }
    }
    return previews;
  } catch (error) {
    revokePreviews(previews);
    throw normalizeError(error);
  } finally { await document.destroy(); }
}

/**
 * Inspects per-page interactive AcroForm widget rectangles, extractable text spans,
 * and whether each page appears to be a scanned/image-only page (zero selectable text).
 * Coordinates are normalized 0..1 relative to the displayed page viewport.
 */
export async function inspectPageStructure(file, { password } = {}) {
  const document = await loadPdf(file, password);
  const pages = [];
  try {
    for (let index = 0; index < document.numPages; index += 1) {
      const page = await document.getPage(index + 1);
      try {
        const viewport = page.getViewport({ scale: 1 });
        const vw = viewport.width || 1;
        const vh = viewport.height || 1;

        // 1. Extractable text lines/spans for honest visual-replacement targeting & scan detection
        const textContent = await page.getTextContent();
        const textItems = [];
        for (const item of textContent.items) {
          const str = typeof item.str === 'string' ? item.str : '';
          if (!str.trim()) continue;
          const tx = item.transform;
          if (!Array.isArray(tx) || tx.length < 6) continue;
          const fontHeight = Math.max(6, Math.hypot(tx[2], tx[3]) || Math.abs(item.height) || 12);
          const pdfX = tx[4];
          const pdfY = tx[5];
          const pdfW = Math.max(fontHeight * 0.6, Number(item.width) || str.length * fontHeight * 0.5);
          const rect = viewport.convertToViewportRectangle([pdfX, pdfY - fontHeight * 0.2, pdfX + pdfW, pdfY + fontHeight * 1.05]);
          const left = Math.max(0, Math.min(rect[0], rect[2]) / vw);
          const top = Math.max(0, Math.min(rect[1], rect[3]) / vh);
          const right = Math.min(1, Math.max(rect[0], rect[2]) / vw);
          const bottom = Math.min(1, Math.max(rect[1], rect[3]) / vh);
          const w = right - left;
          const h = bottom - top;
          if (w > 0.004 && h > 0.004) {
            textItems.push({
              id: `p${index}-t${textItems.length}`,
              page0: index,
              str,
              x: left,
              y: top,
              w,
              h,
              fontSize: Math.round(fontHeight * 10) / 10,
            });
          }
        }

        // Group nearby fragments on the same visual line into convenient clickable lines
        const textBlocks = [];
        const sorted = [...textItems].sort((a, b) => (Math.abs(a.y - b.y) > 0.01 ? a.y - b.y : a.x - b.x));
        for (const span of sorted) {
          const prev = textBlocks[textBlocks.length - 1];
          if (
            prev &&
            Math.abs(prev.y - span.y) <= Math.max(prev.h, span.h) * 0.65 &&
            span.x - (prev.x + prev.w) <= 0.04 &&
            span.x >= prev.x - 0.01
          ) {
            const gap = span.x - (prev.x + prev.w);
            prev.str = gap > 0.004 && !/\s$/.test(prev.str) && !/^\s/.test(span.str) ? `${prev.str} ${span.str}` : `${prev.str}${span.str}`;
            const right = Math.max(prev.x + prev.w, span.x + span.w);
            const bottom = Math.max(prev.y + prev.h, span.y + span.h);
            prev.x = Math.min(prev.x, span.x);
            prev.y = Math.min(prev.y, span.y);
            prev.w = right - prev.x;
            prev.h = bottom - prev.y;
            prev.fontSize = Math.round(((prev.fontSize + span.fontSize) / 2) * 10) / 10;
          } else {
            textBlocks.push({ ...span });
          }
        }

        // 2. Interactive AcroForm widget rectangles for direct on-page form filling
        const annots = await page.getAnnotations({ intent: 'display' });
        const widgets = [];
        for (const annot of annots) {
          if (annot?.subtype !== 'Widget' || !annot.fieldName || !Array.isArray(annot.rect)) continue;
          const rect = viewport.convertToViewportRectangle(annot.rect);
          const left = Math.max(0, Math.min(rect[0], rect[2]) / vw);
          const top = Math.max(0, Math.min(rect[1], rect[3]) / vh);
          const right = Math.min(1, Math.max(rect[0], rect[2]) / vw);
          const bottom = Math.min(1, Math.max(rect[1], rect[3]) / vh);
          const w = right - left;
          const h = bottom - top;
          if (w < 0.005 || h < 0.005) continue;
          let widgetType = 'unknown';
          if (annot.fieldType === 'Tx') widgetType = 'text';
          else if (annot.fieldType === 'Btn') widgetType = annot.checkBox ? 'checkbox' : annot.radioButton ? 'radio' : 'button';
          else if (annot.fieldType === 'Ch') widgetType = annot.combo ? 'dropdown' : 'option-list';
          else if (annot.fieldType === 'Sig') widgetType = 'signature';
          widgets.push({
            id: annot.id || `p${index}-w${widgets.length}`,
            page0: index,
            name: annot.fieldName,
            type: widgetType,
            x: left,
            y: top,
            w,
            h,
            readOnly: Boolean(annot.readOnly),
            multiLine: Boolean(annot.multiLine),
            maxLen: Number.isInteger(annot.maxLen) && annot.maxLen > 0 ? annot.maxLen : undefined,
            radioValue: annot.buttonValue || '',
            options: Array.isArray(annot.options) ? annot.options.map((o) => o.exportValue ?? o.displayValue ?? String(o)) : [],
          });
        }

        pages.push({
          page0: index,
          width: vw,
          height: vh,
          isScanned: textBlocks.length === 0,
          textBlocks,
          widgets,
        });
      } finally {
        page.cleanup();
      }
    }
    return pages;
  } finally {
    await document.destroy();
  }
}

export function revokePreviews(previews = []) {
  for (const preview of previews) if (preview?.url?.startsWith('blob:')) URL.revokeObjectURL(preview.url);
}

function describeField(field) {
  let type = 'unknown'; let value = null; let options = [];
  if (field instanceof PDFTextField) { type = 'text'; value = field.getText() || ''; }
  else if (field instanceof PDFCheckBox) { type = 'checkbox'; value = field.isChecked(); }
  else if (field instanceof PDFDropdown) { type = 'dropdown'; value = field.getSelected(); options = field.getOptions(); }
  else if (field instanceof PDFOptionList) { type = 'option-list'; value = field.getSelected(); options = field.getOptions(); }
  else if (field instanceof PDFRadioGroup) { type = 'radio'; value = field.getSelected() || ''; options = field.getOptions(); }
  else if (field instanceof PDFButton) type = 'button';
  else if (field instanceof PDFSignature) type = 'signature';
  return { name: field.getName(), type, value, options };
}

function acroForm(document) {
  const form = document.getForm();
  if (form.hasXFA()) fail('NOT_IMPLEMENTED', 'XFA forms are not supported.');
  return form;
}

export async function inspectForm(file) {
  try { return acroForm(await editablePdf(file)).getFields().map(describeField); }
  catch (error) { throw normalizeError(error); }
}

async function copySelection(source, indices) {
  assertPageCount(indices.length);
  const result = await newPdf();
  const pages = await result.copyPages(source, indices);
  pages.forEach((page) => result.addPage(page));
  return result;
}

async function merge(files, options, report) {
  const result = await newPdf();
  let total = 0;
  for (let index = 0; index < files.length; index += 1) {
    const source = await editablePdf(files[index]);
    total += source.getPageCount();
    assertPageCount(total);
    const pages = await result.copyPages(source, source.getPageIndices());
    pages.forEach((page) => result.addPage(page));
    report(0.1 + 0.8 * (index + 1) / files.length);
  }
  return pdfResult(result, 'merged.pdf', { inputBytes: files.reduce((sum, file) => sum + inputSize(file), 0), warnings: ['Page copying is not a form-field or digital-signature merge. Verify interactive fields and links.'] });
}

async function selectPages(toolId, file, options, report) {
  const source = await editablePdf(file);
  const count = source.getPageCount();
  const stem = filenameStem(file);
  if (toolId === 'split-pdf' && options.splitAll === true) {
    const zip = new JSZip();
    for (let index = 0; index < count; index += 1) {
      const result = await copySelection(source, [index]);
      zip.file(`${stem}-page-${String(index + 1).padStart(3, '0')}.pdf`, await result.save({ updateFieldAppearances: false }));
      report(0.1 + 0.8 * (index + 1) / count);
    }
    return zipResult(zip, `${stem}-split.zip`, { pages: count, files: count });
  }
  let indices;
  if (toolId === 'organize-pdf') {
    if (options.order === undefined) indices = source.getPageIndices();
    else {
      if (!Array.isArray(options.order)) fail('INVALID_RANGE', 'Page order must be an array of zero-based indices.');
      if (!options.order.length) fail('EMPTY_RESULT');
      indices = options.order.map((index) => numeric(index, undefined, { min: 0, max: count - 1, integer: true }));
    }
  } else if (toolId === 'delete-pages') {
    const removed = new Set(rangeIndices(options.range, count, false));
    indices = source.getPageIndices().filter((index) => !removed.has(index));
  } else indices = rangeIndices(options.range, count);
  if (!indices.length) fail('EMPTY_RESULT', 'Deleting every page would create an empty PDF.');
  report(0.5);
  return pdfResult(await copySelection(source, indices), `${stem}-${toolId.replace('-pdf', '')}.pdf`);
}

async function imagesToPdf(files, options, report) {
  assertPageCount(files.length);
  const document = await newPdf();
  const dpi = numeric(options.dpi, 96, { min: 36, max: 600 });
  for (let index = 0; index < files.length; index += 1) {
    const decoded = await decodeImage(files[index]);
    let canvas;
    try {
      canvas = makeCanvas(decoded.width, decoded.height);
      canvas.getContext('2d').drawImage(decoded.image, 0, 0);
      const image = await document.embedPng(await (await canvasBlob(canvas)).arrayBuffer());
      const width = decoded.width * 72 / dpi;
      const height = decoded.height * 72 / dpi;
      const page = document.addPage([width, height]);
      page.drawImage(image, { x: 0, y: 0, width, height });
    } finally { disposeCanvas(canvas); decoded.close(); }
    report(0.1 + 0.8 * (index + 1) / files.length);
  }
  return pdfResult(document, 'images.pdf', { warnings: ['Images are decoded and embedded as PNG; JPEG inputs may become larger. EXIF orientation follows the browser image decoder.'] });
}

async function pageImages(toolId, file, options, report) {
  const format = toolId === 'extract-images' ? 'png' : String(options.format || 'png').toLowerCase();
  if (!['png', 'jpg', 'jpeg'].includes(format)) fail('INVALID_RANGE', 'Choose PNG or JPG.');
  const extension = format === 'png' ? 'png' : 'jpg';
  const scale = numeric(options.scale, 1.5, { min: 0.1, max: 4 });
  const quality = numeric(options.quality, 0.9, { min: 0.1, max: 1 });
  const document = await loadPdf(file, options.password);
  const zip = new JSZip();
  try {
    const indices = rangeIndices(options.range, document.numPages);
    for (let position = 0; position < indices.length; position += 1) {
      const index = indices[position];
      const rendered = await renderPage(document, index, scale);
      try {
        const blob = await canvasBlob(rendered.canvas, extension === 'png' ? 'image/png' : 'image/jpeg', quality);
        zip.file(`${filenameStem(file)}-page-${String(index + 1).padStart(3, '0')}.${extension}`, blob);
      } finally { disposeRendered(rendered); }
      report(0.1 + 0.8 * (position + 1) / indices.length);
    }
    return zipResult(zip, `${filenameStem(file)}-${toolId === 'extract-images' ? 'snapshots' : 'images'}.zip`, { pages: indices.length, format: extension, warnings: toolId === 'extract-images' ? ['Exports rendered page snapshots, not original embedded image objects.'] : [] });
  } finally { await document.destroy(); }
}

async function textPages(file, password, report = () => {}) {
  const document = await loadPdf(file, password);
  const pages = [];
  try {
    for (let index = 0; index < document.numPages; index += 1) {
      const page = await document.getPage(index + 1);
      try {
        const content = await page.getTextContent();
        let line = ''; let previousY; const lines = [];
        for (const item of content.items) {
          if (typeof item.str !== 'string') continue;
          const y = item.transform?.[5];
          if (line && Number.isFinite(y) && Number.isFinite(previousY) && Math.abs(y - previousY) > 2) { lines.push(line.trimEnd()); line = ''; }
          if (line && item.str && !/\s$/.test(line) && !/^\s/.test(item.str)) line += ' ';
          line += item.str;
          previousY = y;
          if (item.hasEOL) { lines.push(line.trimEnd()); line = ''; previousY = undefined; }
        }
        if (line) lines.push(line.trimEnd());
        pages.push(lines.join('\n'));
      } finally { page.cleanup(); }
      report((index + 1) / document.numPages);
    }
    return pages;
  } finally { await document.destroy(); }
}

function joinedPages(pages) { return pages.map((text, index) => `--- Page ${index + 1} ---\n${text}`).join('\n\n'); }
const textWarnings = ['Text extraction follows PDF text-item order, not a guaranteed reading order. Scans require OCR. Tables, complex columns and graphics are not reconstructed.'];

async function extractText(toolId, file, options, report) {
  const pages = await textPages(file, options.password, (value) => report(0.1 + value * 0.8));
  if (!pages.some((text) => text.trim())) fail('EMPTY_RESULT', 'No selectable text was found. Try OCR for scans.');
  if (toolId === 'pdf-to-markdown') {
    const escaped = (text) => text.replace(/\\/g, '\\\\').replace(/([`*_{}\[\]<>#+.!|~-])/g, '\\$1');
    const text = pages.map((page, index) => `## Page ${index + 1}\n\n${escaped(page)}`).join('\n\n') + '\n';
    return textResult(text, `${filenameStem(file)}.md`, { pages: pages.length, warnings: textWarnings }, true);
  }
  return textResult(joinedPages(pages) + '\n', `${filenameStem(file)}.txt`, { pages: pages.length, warnings: textWarnings });
}

async function rasterPdf(file, options, report, { toolId, annotations = [], requireRedactions = false } = {}) {
  const document = await loadPdf(file, options.password);
  const result = await newPdf();
  const quality = numeric(options.quality, 0.6, { min: 0.1, max: 1 });
  const scale = numeric(options.scale, toolId === 'compress-pdf' ? 0.75 + quality * 1.25 : 2, { min: 0.25, max: 4 });
  const lossless = toolId !== 'compress-pdf';
  try {
    const byPage = annotationsFor(annotations, document.numPages);
    if (requireRedactions && ![...byPage.values()].flat().some((a) => a.type === 'redact')) fail('EMPTY_RESULT', 'Mark at least one redaction rectangle.');
    for (let index = 0; index < document.numPages; index += 1) {
      const rendered = await renderPage(document, index, scale);
      try {
        const list = byPage.get(index) || [];
        if (list.length) await paintAnnotations(rendered.canvas, list, scale, rendered.dimensions.width, rendered.dimensions.height);
        const blob = await canvasBlob(rendered.canvas, lossless ? 'image/png' : 'image/jpeg', quality);
        const image = lossless ? await result.embedPng(await blob.arrayBuffer()) : await result.embedJpg(await blob.arrayBuffer());
        // PDF.js viewport includes crop box, rotation and UserUnit. Reset /Rotate,
        // preserve displayed physical dimensions, and never copy original objects.
        const width = rendered.dimensions.width; const height = rendered.dimensions.height;
        const page = result.addPage([width, height]);
        page.drawImage(image, { x: 0, y: 0, width, height });
      } finally { disposeRendered(rendered); }
      report(0.1 + 0.8 * (index + 1) / document.numPages);
    }
    const warnings = ['Raster output: selectable text, vector detail, links, fields, attachments, scripts and digital signatures are not preserved. No source metadata or source page objects are copied.'];
    if (toolId === 'compress-pdf') warnings.push('JPEG rasterization can increase file size. The reported reduction is measured and may be negative.');
    if (requireRedactions) warnings.push('All pages are rebuilt as lossless snapshots, including unmarked pages. Redaction rectangles use opaque black pixels. Unmarked visible sensitive content remains visible.');
    const output = await pdfResult(result, `${filenameStem(file)}-${toolId?.replace('-pdf', '') || 'raster'}.pdf`, { inputBytes: inputSize(file), rasterized: true, warnings });
    output.stats.reductionPercent = (1 - output.blob.size / inputSize(file)) * 100;
    output.stats.savedBytes = inputSize(file) - output.blob.size;
    return output;
  } finally { await document.destroy(); }
}

/** Put a display-oriented overlay back into the original page coordinate system. */
async function embedOverlay(document, targetPage, viewport, canvas) {
  const image = await document.embedPng(await (await canvasBlob(canvas)).arrayBuffer());
  const bottomLeft = viewport.convertToPdfPoint(0, viewport.height);
  const bottomRight = viewport.convertToPdfPoint(viewport.width, viewport.height);
  const topLeft = viewport.convertToPdfPoint(0, 0);
  const dx = bottomRight[0] - bottomLeft[0]; const dy = bottomRight[1] - bottomLeft[1];
  targetPage.drawImage(image, {
    x: bottomLeft[0], y: bottomLeft[1], width: Math.hypot(dx, dy),
    height: Math.hypot(topLeft[0] - bottomLeft[0], topLeft[1] - bottomLeft[1]),
    rotate: degrees(Math.atan2(dy, dx) * 180 / Math.PI),
  });
}

async function annotate(file, options, report, toolId) {
  let annotations = options.annotations || [];
  if (!annotations.length && options.text) annotations = [{ page0: 0, type: toolId === 'sign-pdf' ? 'sign' : 'text', x: 0.1, y: 0.1, w: 0.8, h: 0.15, text: options.text, fontSize: options.fontSize, color: options.color }];
  if (!Array.isArray(annotations)) fail('INVALID_RANGE');
  if (toolId === 'fill-forms' && annotations.some((a) => a?.type === 'redact') && options.fields && Object.keys(options.fields).length) fail('NOT_IMPLEMENTED', 'Fill the form first, then redact the resulting PDF in a separate operation.');
  if (annotations.some((a) => a?.type === 'redact')) return rasterPdf(file, options, report, { toolId: 'redact-pdf', annotations, requireRedactions: true });
  const document = await editablePdf(file);
  const byPage = annotationsFor(annotations, document.getPageCount());
  const hasFieldUpdates = Boolean(options.fields && Object.keys(options.fields).length);
  if (!byPage.size && !hasFieldUpdates && !(toolId === 'fill-forms' && options.flatten === true)) fail('EMPTY_RESULT', 'Add an annotation or supply form values.');
  if (toolId === 'fill-forms' || hasFieldUpdates) await fillFields(document, options);
  if (byPage.size) {
    const renderer = await loadPdf(file, options.password);
    try {
      let completed = 0;
      const scale = numeric(options.scale, 2.5, { min: 0.25, max: 4 });
      for (const [index, list] of byPage) {
        const page = await renderer.getPage(index + 1);
        let canvas;
        try {
          const viewport = page.getViewport({ scale: 1 });
          canvas = makeCanvas(viewport.width * scale, viewport.height * scale);
          await paintAnnotations(canvas, list, scale, viewport.width, viewport.height);
          await embedOverlay(document, document.getPage(index), viewport, canvas);
        } finally { disposeCanvas(canvas); page.cleanup(); }
        completed += 1;
        report(0.1 + 0.8 * completed / byPage.size);
      }
    } finally { await renderer.destroy(); }
  }
  return pdfResult(document, `${filenameStem(file)}-${toolId.replace('-pdf', '')}.pdf`, { warnings: ['Adds content without editing existing glyphs. Text and signatures use embedded browser-shaped bitmaps; typed or image signatures are not cryptographic digital signatures.'] });
}

// Create actual AcroForm widget appearance streams containing Unicode glyph bitmaps.
// The field's real value remains in /V, so it stays editable until flattened.
async function unicodeFieldAppearance(document, field, text) {
  await globalThis.document?.fonts?.ready;
  const form = document.getForm();
  const widgets = field.acroField.getWidgets();
  if (!widgets.length) fail('NOT_IMPLEMENTED', 'The form field has no visible widget.');
  for (const widget of widgets) {
    const rectangle = widget.getRectangle();
    if (!(rectangle.width > 0 && rectangle.height > 0)) fail('INVALID_RANGE', 'The form widget rectangle is invalid.');
    const rotation = ((widget.getAppearanceCharacteristics()?.getRotation() || 0) % 360 + 360) % 360;
    if (rotation !== 0) fail('NOT_IMPLEMENTED', 'Rotated form-widget appearances are not supported.');
    const scale = 2;
    const canvas = makeCanvas(rectangle.width * scale, rectangle.height * scale);
    try {
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
      const border = Math.min(2 * scale, rectangle.width * scale / 10, rectangle.height * scale / 10);
      const box = { x: border, y: border, w: canvas.width - border * 2, h: canvas.height - border * 2 };
      let size = Math.min(12 * scale, box.h / 1.25);
      // Fit rather than truncate, with an explicit minimum readable glyph size.
      while (size >= 4 * scale) {
        try { paintText(context, text, box, size, '#111827'); break; }
        catch (error) { if (error.code !== 'INVALID_RANGE') throw error; size -= scale; }
      }
      if (text && size < 4 * scale) fail('INVALID_RANGE', 'A form value is too long to fit its widget.');
      const image = await document.embedPng(await (await canvasBlob(canvas)).arrayBuffer());
      const operators = drawImage('FieldImage', { x: 0, y: 0, width: rectangle.width, height: rectangle.height, rotate: degrees(0), xSkew: degrees(0), ySkew: degrees(0) });
      const stream = document.context.formXObject(operators, {
        BBox: [0, 0, rectangle.width, rectangle.height], Matrix: [1, 0, 0, 1, 0, 0],
        Resources: { XObject: { FieldImage: image.ref } },
      });
      widget.setNormalAppearance(document.context.register(stream));
    } finally { disposeCanvas(canvas); }
  }
  form.markFieldAsClean(field.ref);
}

async function fillFields(document, options) {
  const form = acroForm(document);
  const values = options.fields || {};
  if (!values || typeof values !== 'object' || Array.isArray(values)) fail('INVALID_RANGE', 'Form values must be keyed by field name.');
  const available = new Map(form.getFields().map((field) => [field.getName(), field]));
  for (const [name, supplied] of Object.entries(values)) {
    const field = available.get(name);
    if (!field) fail('INVALID_RANGE', 'An unknown form field was supplied.');
    if (field.isReadOnly()) fail('UNAUTHORIZED', 'A requested form field is read-only.');
    if (field instanceof PDFTextField) {
      const text = String(supplied ?? '');
      const max = field.getMaxLength();
      if (max !== undefined && text.length > max) fail('INVALID_RANGE', 'A form value exceeds its maximum length.');
      field.setText(text);
      await unicodeFieldAppearance(document, field, text);
    } else if (field instanceof PDFCheckBox) {
      if (typeof supplied !== 'boolean') fail('INVALID_RANGE', 'Checkbox values must be boolean.');
      if (supplied) field.check(); else field.uncheck();
      field.defaultUpdateAppearances(); form.markFieldAsClean(field.ref);
    } else if (field instanceof PDFRadioGroup) {
      if (supplied === '' || supplied === null) field.clear();
      else {
        if (!field.getOptions().includes(String(supplied))) fail('INVALID_RANGE', 'A radio value is not one of its options.');
        field.select(String(supplied));
      }
      field.defaultUpdateAppearances(); form.markFieldAsClean(field.ref);
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      const selections = Array.isArray(supplied) ? supplied.map(String) : supplied === null || supplied === '' ? [] : [String(supplied)];
      if (selections.length > 1 && !field.isMultiselect()) fail('INVALID_RANGE', 'This form field is not multi-select.');
      const editable = field instanceof PDFDropdown && field.isEditable();
      if (!editable && selections.some((value) => !field.getOptions().includes(value))) fail('INVALID_RANGE', 'A selected value is not one of the field options.');
      if (!selections.length) field.clear(); else field.select(selections);
      await unicodeFieldAppearance(document, field, selections.join('\n'));
    } else fail('NOT_IMPLEMENTED', 'Button and digital-signature fields cannot be filled by this tool.');
  }
  if (options.flatten === true) {
    // Ensure any pre-existing Unicode fields without an appearance also get one.
    for (const field of form.getFields()) {
      const description = describeField(field);
      if (['text', 'dropdown', 'option-list'].includes(description.type)) {
        const text = Array.isArray(description.value) ? description.value.join('\n') : String(description.value || '');
        await unicodeFieldAppearance(document, field, text);
      }
    }
    form.flatten({ updateFieldAppearances: false });
  }
  document.catalog.lookupMaybe(PDFName.of('AcroForm'), PDFDict)?.delete(PDFName.of('NeedAppearances'));
}

async function stamp(toolId, file, options, report) {
  const document = await editablePdf(file);
  const renderer = await loadPdf(file, options.password);
  const color = colorValue(options.color, '#6b7280');
  const start = numeric(options.start, 1, { min: 0, max: 1000000, integer: true });
  const position = options.position || 'bottom-center';
  if (toolId === 'page-numbers' && !['bottom-left', 'bottom-center', 'bottom-right', 'top-left', 'top-center', 'top-right'].includes(position)) fail('INVALID_RANGE', 'Choose a top/bottom and left/center/right position.');
  const watermark = String(options.text || 'CONFIDENTIAL');
  const opacity = numeric(options.opacity, toolId === 'watermark-pdf' ? 0.25 : 1, { min: 0.01, max: 1 });
  try {
    for (let index = 0; index < renderer.numPages; index += 1) {
      const page = await renderer.getPage(index + 1);
      let canvas;
      try {
        const viewport = page.getViewport({ scale: 1 });
        const scale = 2;
        canvas = makeCanvas(viewport.width * scale, viewport.height * scale);
        const context = canvas.getContext('2d');
        context.globalAlpha = opacity;
        const size = numeric(options.fontSize, toolId === 'watermark-pdf' ? Math.min(36, viewport.width / Math.max(watermark.length, 1)) : 12, { min: 1, max: 1000 }) * scale;
        if (toolId === 'watermark-pdf') {
          const box = { x: canvas.width * 0.05, y: canvas.height * 0.45, w: canvas.width * 0.9, h: canvas.height * 0.4 };
          paintText(context, watermark, box, size, color, { center: true });
        } else {
          const margin = 18 * scale;
          const width = canvas.width - margin * 2;
          const height = size * 1.25;
          const top = position.startsWith('top-') ? margin : canvas.height - margin - height;
          if (width <= 0 || top < 0) fail('INVALID_RANGE', 'The page is too small for the requested number placement.');
          context.font = `${size}px sans-serif`; context.fillStyle = color;
          context.textBaseline = 'top'; context.direction = 'ltr';
          const text = String(start + index);
          if (context.measureText(text).width > width) fail('INVALID_RANGE', 'The page number does not fit.');
          const alignment = position.split('-')[1];
          context.textAlign = alignment === 'center' ? 'center' : alignment;
          const anchor = alignment === 'left' ? margin : alignment === 'right' ? canvas.width - margin : canvas.width / 2;
          context.fillText(text, anchor, top);
        }
        await embedOverlay(document, document.getPage(index), viewport, canvas);
      } finally { disposeCanvas(canvas); page.cleanup(); }
      report(0.1 + 0.8 * (index + 1) / renderer.numPages);
    }
    return pdfResult(document, `${filenameStem(file)}-${toolId}.pdf`, { warnings: ['Stamps are visual additions, not encryption or cryptographic protection.'] });
  } finally { await renderer.destroy(); }
}

async function simpleEdit(toolId, file, options, report) {
  const document = await editablePdf(file);
  const indices = rangeIndices(options.range, document.getPageCount());
  if (toolId === 'rotate-pdf') {
    const angle = numeric(options.angle, 90, { min: -3600, max: 3600, integer: true });
    if (angle % 90 !== 0) fail('INVALID_RANGE', 'PDF rotation must be a multiple of 90 degrees.');
    for (const index of indices) {
      const page = document.getPage(index);
      page.setRotation(degrees(((page.getRotation().angle + angle) % 360 + 360) % 360));
    }
  } else if (toolId === 'crop-pdf') {
    if (!options.crop || typeof options.crop !== 'object') fail('INVALID_RANGE', 'Specify crop margins in PDF points.');
    const crop = Object.fromEntries(['left', 'top', 'right', 'bottom'].map((side) => [side, numeric(options.crop[side], 0, { min: 0 })]));
    for (const index of indices) {
      const page = document.getPage(index);
      const box = page.getCropBox();
      const userUnit = pageUserUnit(page);
      const margins = Object.fromEntries(Object.entries(crop).map(([side, value]) => [side, value / userUnit]));
      // Margins are in the displayed orientation. Convert them to unrotated axes.
      const angle = ((page.getRotation().angle % 360) + 360) % 360;
      let raw;
      if (angle === 0) raw = margins;
      else if (angle === 90) raw = { left: margins.top, top: margins.right, right: margins.bottom, bottom: margins.left };
      else if (angle === 180) raw = { left: margins.right, top: margins.bottom, right: margins.left, bottom: margins.top };
      else if (angle === 270) raw = { left: margins.bottom, top: margins.left, right: margins.top, bottom: margins.right };
      else fail('INVALID_RANGE', 'The existing rotation is not a multiple of 90 degrees.');
      const width = box.width - raw.left - raw.right; const height = box.height - raw.top - raw.bottom;
      if (width <= 0 || height <= 0) fail('INVALID_RANGE', 'Crop margins would remove the entire visible page.');
      page.setCropBox(box.x + raw.left, box.y + raw.bottom, width, height);
    }
  } else if (toolId === 'insert-blank') {
    const count = numeric(options.count, 1, { min: 1, max: MAX_PAGES, integer: true });
    const position = numeric(options.position, document.getPageCount() + 1, { min: 1, max: document.getPageCount() + 1, integer: true });
    assertPageCount(document.getPageCount() + count);
    const reference = document.getPage(Math.min(position - 1, document.getPageCount() - 1));
    const box = reference.getCropBox();
    const angle = ((reference.getRotation().angle % 360) + 360) % 360;
    const unit = pageUserUnit(reference);
    const size = (angle % 180 === 0 ? [box.width, box.height] : [box.height, box.width]).map((value) => value * unit);
    for (let index = 0; index < count; index += 1) document.insertPage(position - 1 + index, size);
  } else if (toolId === 'metadata-pdf') {
    if (options.remove === true) {
      const info = document.context.trailerInfo.Info;
      if (info instanceof PDFRef) document.context.delete(info);
      document.context.trailerInfo.Info = undefined;
      removeMetadataObject(document, document.catalog);
      for (const page of document.getPages()) removeMetadataObject(document, page.node);
    } else {
      const mappings = { title: 'setTitle', author: 'setAuthor', subject: 'setSubject' };
      for (const [key, method] of Object.entries(mappings)) if (options[key] !== undefined) document[method](String(options[key]));
      if (options.keywords !== undefined) {
        const words = Array.isArray(options.keywords) ? options.keywords.map(String) : String(options.keywords).split(',').map((word) => word.trim()).filter(Boolean);
        document.setKeywords(words);
      }
      if (!['title', 'author', 'subject', 'keywords'].some((key) => options[key] !== undefined)) fail('EMPTY_RESULT', 'Supply metadata or choose removal.');
      // Avoid stale XMP conflicting with the newly edited document info.
      removeMetadataObject(document, document.catalog);
    }
  }
  report(0.8);
  return pdfResult(document, `${filenameStem(file)}-${toolId.replace('-pdf', '')}.pdf`, { warnings: toolId === 'crop-pdf' ? ['Cropping changes the visible crop box only; content outside it is not permanently removed. Use true redaction for sensitive content.'] : toolId === 'metadata-pdf' ? ['Removal clears document info, document XMP and page metadata references. It is not a full sanitization of attachments, embedded object metadata or visible content.'] : [] });
}

function pageUserUnit(page) {
  const value = page.node.lookupMaybe(PDFName.of('UserUnit'), PDFNumber)?.asNumber() ?? 1;
  if (!Number.isFinite(value) || value <= 0) fail('INVALID_PDF', 'Invalid page UserUnit.');
  return value;
}

function removeMetadataObject(document, dictionary) {
  const key = PDFName.of('Metadata');
  const reference = dictionary.get(key);
  if (reference instanceof PDFRef) document.context.delete(reference);
  dictionary.delete(key);
}

async function repair(file, options, report) {
  try {
    const source = await editablePdf(file);
    const result = await copySelection(source, source.getPageIndices());
    report(0.8);
    return pdfResult(result, `${filenameStem(file)}-rebuilt.pdf`, { warnings: ['Best-effort page-tree and cross-reference rebuild only. Does not diagnose or guarantee repair of corruption. Forms, signatures and document-level features may not survive copying.'] });
  } catch (error) {
    if (normalizeError(error).code !== 'INVALID_PDF') throw error;
    const output = await rasterPdf(file, options, report, { toolId: 'repair-pdf' });
    output.stats.warnings.push('The vector parser could not rebuild the file; PDF.js rendered a best-effort raster reconstruction instead. No guarantee of repairing unreadable or missing content.');
    return output;
  }
}

function lineDiff(left, right) {
  const a = left.split('\n'); const b = right.split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let endA = a.length; let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA -= 1; endB -= 1; }
  // Exact prefix/suffix comparison with full changed blocks, not a capped preview.
  return [...a.slice(start, endA).map((line) => `- ${line}`), ...b.slice(start, endB).map((line) => `+ ${line}`)].join('\n');
}

async function compare(files, options, report) {
  const left = await textPages(files[0], options.passwords?.[0] ?? options.password, (value) => report(0.1 + value * 0.35));
  const right = await textPages(files[1], options.passwords?.[1] ?? options.password, (value) => report(0.45 + value * 0.35));
  const count = Math.max(left.length, right.length);
  let changed = 0;
  const sections = ['PDF text comparison', `Left pages: ${left.length}; right pages: ${right.length}`, 'Only extracted text is compared. This is not visual, layout, image, metadata or signature comparison. Scanned/image-only pages may have no text.\n'];
  for (let index = 0; index < count; index += 1) {
    const presentLeft = index < left.length; const presentRight = index < right.length;
    const a = left[index] || ''; const b = right[index] || '';
    const equal = presentLeft && presentRight && a === b;
    if (!equal) changed += 1;
    sections.push(`=== Page ${index + 1} ===\n${equal ? 'No extracted-text differences.' : `${!presentLeft ? 'Page missing on the left.\n' : !presentRight ? 'Page missing on the right.\n' : ''}${lineDiff(a, b) || 'No extractable text in this missing/added page.'}`}`);
  }
  report(0.9);
  return textResult(sections.join('\n\n') + '\n', 'comparison.txt', { pagesCompared: count, leftPages: left.length, rightPages: right.length, changedPages: changed, warnings: [...textWarnings, 'Same extracted text does not imply visually identical documents.'] });
}

/** Actual Tesseract.js 6 worker protocol, with explicit ownership and termination.
 * A directly owned local Worker avoids createWorker() startup-rejection leaks.
 * The host must copy the installed Tesseract worker/core and traineddata assets.
 */
async function localOcrWorker(language, report) {
  if (typeof Worker === 'undefined' || typeof window === 'undefined') fail('NOT_IMPLEMENTED', 'OCR requires a browser Worker and locally served Tesseract assets.');
  const base = window.location.origin;
  const paths = [
    '/ocr-worker.min.js', '/ocr-core/tesseract-core-lstm.wasm.js',
    '/ocr-core/tesseract-core-lstm.wasm', `/ocr-data/${language}.traineddata`,
  ];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    await Promise.all(paths.map(async (path) => {
      const response = await fetch(new URL(path, base), { method: 'HEAD', signal: controller.signal, credentials: 'same-origin' });
      if (!response.ok || /text\/html/i.test(response.headers.get('content-type') || '')) fail('NOT_IMPLEMENTED', 'Required local OCR assets are unavailable. No CDN fallback is used.');
    }));
  } catch (error) { throw normalizeError(error, 'NOT_IMPLEMENTED'); }
  finally { clearTimeout(timeout); }
  const worker = new Worker(new URL(paths[0], base));
  const pending = new Map(); let serial = 0; let terminated = false;
  const stop = () => {
    if (terminated) return;
    terminated = true; worker.terminate();
    for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(normalizeError(null, 'NOT_IMPLEMENTED')); }
    pending.clear();
  };
  worker.onmessage = ({ data }) => {
    const entry = pending.get(data.jobId);
    if (!entry) return;
    if (data.status === 'progress') {
      if (data.status !== 'reject') entry.progress?.(numericProgress(data.data?.progress));
    } else {
      pending.delete(data.jobId); clearTimeout(entry.timer);
      if (data.status === 'resolve') entry.resolve(data.data);
      else entry.reject(normalizeError(null, entry.code));
    }
  };
  worker.onerror = (event) => { event.preventDefault(); stop(); };
  const call = (action, payload, onProgress, code = 'NOT_IMPLEMENTED') => new Promise((resolve, reject) => {
    if (terminated) { reject(normalizeError(null, 'NOT_IMPLEMENTED')); return; }
    const jobId = `pdfhorizon-${++serial}`;
    const timer = setTimeout(() => {
      pending.delete(jobId); reject(normalizeError(null, 'LIMIT_EXCEEDED')); stop();
    }, 180000);
    pending.set(jobId, { resolve, reject, timer, progress: onProgress, code });
    worker.postMessage({ workerId: 'pdfhorizon-local-ocr', jobId, action, payload });
  });
  try {
    await call('load', { options: { lstmOnly: true, corePath: new URL(paths[1], base).href, logging: false } }, (value) => report(value * 0.03));
    await call('loadLanguage', { langs: language, options: { langPath: new URL('/ocr-data/', base).href, gzip: false, lstmOnly: true, cacheMethod: 'none' } }, (value) => report(0.03 + value * 0.04));
    await call('initialize', { langs: language, oem: 1, config: {} }, (value) => report(0.07 + value * 0.03));
    return {
      recognize: async (canvas, onProgress) => {
        const blob = await canvasBlob(canvas);
        const image = new Uint8Array(await blob.arrayBuffer());
        const data = await call('recognize', { image, options: {}, output: { text: true } }, onProgress, 'INVALID_PDF');
        return String(data?.text || '');
      },
      terminate: stop,
    };
  } catch (error) { stop(); throw error; }
}

function numericProgress(value) { return Math.min(1, Math.max(0, Number(value) || 0)); }

async function ocr(file, options, report) {
  const language = String(options.ocrLang || 'eng');
  if (!['eng', 'spa', 'fra', 'ara', 'hin', 'chi_sim'].includes(language)) fail('INVALID_RANGE', 'Choose an installed supported OCR language.');
  const bytes = await readBytes(file);
  const isPdf = String(file.type || '').includes('pdf') || /\.pdf$/i.test(file.name || '') || String.fromCharCode(...bytes.slice(0, Math.min(1024, bytes.length))).includes('%PDF-');
  let document; let worker; let decoded; let imageCanvas;
  const pages = [];
  try {
    if (isPdf) document = await loadPdf(file, options.password);
    else {
      decoded = await decodeImage(file);
      imageCanvas = makeCanvas(decoded.width, decoded.height);
      const context = imageCanvas.getContext('2d');
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, imageCanvas.width, imageCanvas.height);
      context.drawImage(decoded.image, 0, 0);
    }
    worker = await localOcrWorker(language, report);
    const count = document ? document.numPages : 1;
    const scale = numeric(options.scale, 2, { min: 0.5, max: 4 });
    for (let index = 0; index < count; index += 1) {
      let rendered;
      try {
        if (document) rendered = await renderPage(document, index, scale);
        pages.push(await worker.recognize(rendered?.canvas || imageCanvas, (value) => report(0.1 + 0.8 * (index + value) / count)));
      } finally { disposeRendered(rendered); }
      report(0.1 + 0.8 * (index + 1) / count);
    }
    if (!pages.some((text) => text.trim())) fail('EMPTY_RESULT', 'OCR did not recognize text.');
    return textResult(joinedPages(pages) + '\n', `${filenameStem(file)}-ocr.txt`, { pages: count, language, warnings: ['OCR outputs UTF-8 text only. Searchable PDF output is not implemented. Accuracy depends on language, image quality, orientation and layout. All OCR model requests are same-origin local assets.'] });
  } finally {
    worker?.terminate(); disposeCanvas(imageCanvas); decoded?.close();
    if (document) await document.destroy();
  }
}

/**
 * Processes local files and returns a downloadable Blob, filename and honest stats.
 * onProgress receives a monotonic number in [0,1]. No partial page truncation occurs.
 * Failures use Error.message and Error.code equal to an uppercase public enum.
 */
export async function processPdf(toolId, files, options = {}, onProgress = () => {}) {
  const report = progressReporter(onProgress);
  try {
    const list = Array.from(files || []);
    if (!list.length) fail('NO_FILES');
    for (const file of list) {
      const size = inputSize(file);
      if (size > 100 * 1024 * 1024) fail('FILE_TOO_LARGE');
      if (!size) fail('INVALID_PDF');
    }
    if (!supportedToolIds.includes(toolId)) fail('NOT_IMPLEMENTED', toolId === 'protect-pdf' ? 'Real PDF password encryption is not available in this browser engine. No fake protection output is generated.' : 'This tool is not implemented.');
    if (!options || typeof options !== 'object' || Array.isArray(options)) fail('INVALID_RANGE');
    if (toolId === 'compare-pdf' && list.length !== 2) fail('INVALID_RANGE', 'Comparison requires exactly two PDF files.');
    if (!['merge-pdf', 'compare-pdf', 'images-to-pdf'].includes(toolId) && list.length !== 1) fail('INVALID_RANGE', 'This tool accepts exactly one input file; extra files are not silently ignored.');
    if (toolId === 'unlock-pdf' && options.authorized !== true) fail('UNAUTHORIZED', 'Explicit authorization is required to unlock a PDF.');
    report(0);
    let result;
    if (toolId === 'merge-pdf') result = await merge(list, options, report);
    else if (['split-pdf', 'extract-pages', 'delete-pages', 'organize-pdf'].includes(toolId)) result = await selectPages(toolId, list[0], options, report);
    else if (toolId === 'images-to-pdf') result = await imagesToPdf(list, options, report);
    else if (['pdf-to-images', 'extract-images'].includes(toolId)) result = await pageImages(toolId, list[0], options, report);
    else if (['extract-text', 'pdf-to-markdown'].includes(toolId)) result = await extractText(toolId, list[0], options, report);
    else if (['compress-pdf', 'flatten-pdf', 'unlock-pdf', 'redact-pdf'].includes(toolId)) result = await rasterPdf(list[0], options, report, { toolId, annotations: toolId === 'redact-pdf' ? options.annotations || [] : [], requireRedactions: toolId === 'redact-pdf' });
    else if (['edit-pdf', 'add-text', 'sign-pdf', 'fill-forms'].includes(toolId)) result = await annotate(list[0], options, report, toolId);
    else if (['watermark-pdf', 'page-numbers'].includes(toolId)) result = await stamp(toolId, list[0], options, report);
    else if (['rotate-pdf', 'metadata-pdf', 'crop-pdf', 'insert-blank'].includes(toolId)) result = await simpleEdit(toolId, list[0], options, report);
    else if (toolId === 'repair-pdf') result = await repair(list[0], options, report);
    else if (toolId === 'compare-pdf') result = await compare(list, options, report);
    else if (toolId === 'ocr-pdf') result = await ocr(list[0], options, report);
    else fail('NOT_IMPLEMENTED');
    if (!result?.blob?.size) fail('EMPTY_RESULT');
    report(1);
    return result;
  } catch (error) { throw normalizeError(error); }
}
