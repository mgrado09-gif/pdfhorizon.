import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, ArrowDown, Upload, FileText, Trash2, Plus, Download, Loader2, ShieldCheck, AlertCircle, X, GripVertical, Copy, RotateCcw } from 'lucide-react';
import { previewPages, inspectForm, inspectPageStructure, processPdf, supportedToolIds } from '../pdf/engine.js';
import SignaturePad from './SignaturePad.jsx';
import DirectPdfEditor from './DirectPdfEditor.jsx';
import defaultLabels from '../../reports/workspace-labels.json';

const PREVIEW_SCALE = 1;
const EDITOR_PREVIEW_SCALE = 1.5;
const EDITOR_TOOLS = new Set(['edit-pdf', 'add-text', 'sign-pdf', 'fill-forms', 'redact-pdf']);
const MULTI_TOOLS = new Set(['merge-pdf', 'compare-pdf', 'images-to-pdf']);
const RANGE_TOOLS = new Set(['split-pdf', 'extract-pages', 'delete-pages', 'rotate-pdf', 'crop-pdf', 'pdf-to-images', 'extract-images']);
const ERROR_LABELS = {
  NO_FILES: 'errorNoFiles', FILE_TOO_LARGE: 'errorFileTooLarge', INVALID_PDF: 'errorInvalidPdf',
  INVALID_RANGE: 'errorInvalidRange', EMPTY_RESULT: 'errorEmptyResult', PASSWORD_REQUIRED: 'errorPasswordRequired',
  UNAUTHORIZED: 'errorUnauthorized', NOT_IMPLEMENTED: 'errorNotImplemented', LIMIT_EXCEEDED: 'errorLimitExceeded',
};
const inputClass = 'block w-full min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50';
const buttonClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-45';
const panelClass = 'min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm';
const clamp = (number, min, max) => Math.max(min, Math.min(max, number));
let nextId = 0;
const uid = () => `pdf-workspace-${++nextId}`;
const isImage = (file) => /^image\/(png|jpeg|webp)$/.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
const isPdf = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
const release = (previews) => previews.forEach((item) => item.pages.forEach((page) => { if (page.url?.startsWith('blob:')) URL.revokeObjectURL(page.url); }));
const errorLabel = (error) => ERROR_LABELS[error?.code] || ERROR_LABELS[error?.message] || 'errorGeneric';
const initialOptions = (id) => ({
  range: '', splitAll: false, angle: 90, quality: 0.6, format: 'png', password: '', authorized: false,
  text: '', fontSize: id === 'watermark-pdf' ? 28 : 16, color: '#111827', opacity: 0.25,
  fontFamily: 'sans', align: 'auto', dir: 'auto',
  start: 1, position: id === 'insert-blank' ? 1 : 'bottom-center', count: 1,
  title: '', author: '', subject: '', keywords: '', remove: false, flatten: false,
  crop: { left: 0, top: 0, right: 0, bottom: 0 }, ocrLang: 'eng',
});
const initialMode = (id) => id === 'redact-pdf' ? 'redact' : id === 'sign-pdf' ? 'sign' : 'text';

function Field({ title, children, help }) {
  return <label className="block min-w-0 space-y-1.5 text-sm"><span className="font-medium">{title}</span>{children}{help && <span className="block text-xs leading-relaxed text-slate-500 dark:text-slate-400">{help}</span>}</label>;
}
function Notice({ children }) {
  return <div className="flex min-w-0 items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><p className="min-w-0 break-words">{children}</p></div>;
}
function IconButton({ label, children, ...props }) {
  return <button type="button" title={label} aria-label={label} className={`${buttonClass} shrink-0 px-2`} {...props}>{children}</button>;
}
function moveItem(items, from, to) {
  if (from < 0 || from >= items.length || to < 0 || to >= items.length || from === to) return items;
  const result = [...items]; const [item] = result.splice(from, 1); result.splice(to, 0, item); return result;
}
function warningKey(id, stats) {
  if (id === 'compress-pdf') return 'compressionWarning';
  if (id === 'redact-pdf') return 'redactionWarning';
  if (id === 'unlock-pdf') return 'unlockWarning';
  if (id === 'repair-pdf') return 'repairWarning';
  if (stats?.rasterized || id === 'flatten-pdf') return 'rasterWarning';
  if (id === 'ocr-pdf') return 'ocrWarning';
  if (id === 'compare-pdf') return 'compareCount';
  if (['extract-text', 'pdf-to-markdown'].includes(id)) return 'textExtractionWarning';
  if (id === 'extract-images') return 'snapshotWarning';
  if (id === 'images-to-pdf') return 'imageConversionWarning';
  if (id === 'crop-pdf') return 'cropWarning';
  if (id === 'metadata-pdf') return 'metadataWarning';
  if (['watermark-pdf', 'page-numbers'].includes(id)) return 'watermarkWarning';
  if (EDITOR_TOOLS.has(id)) return 'editLimit';
  if (['merge-pdf', 'split-pdf', 'extract-pages', 'delete-pages', 'organize-pdf'].includes(id)) return 'copyWarning';
  return 'genericResultWarning';
}

export default function PdfWorkspace({ toolId, tool, t, lang = 'en', navigate }) {
  const label = useCallback((key) => t?.editor?.[key] || defaultLabels[key] || key, [t]);
  const legacy = (key, fallback) => t?.toolWorkspace?.[key] || label(fallback);
  const [files, setFiles] = useState([]);
  const [options, setOptions] = useState(() => initialOptions(toolId));
  const [previews, setPreviews] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [pageStructures, setPageStructures] = useState([]);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [previewPassword, setPreviewPassword] = useState('');
  const [pageOrder, setPageOrder] = useState([]);
  const [activePage, setActivePage] = useState(0);
  const [annotations, setAnnotations] = useState([]);
  const [historyPast, setHistoryPast] = useState([]);
  const [historyFuture, setHistoryFuture] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [mode, setMode] = useState(() => initialMode(toolId));
  const [overlayText, setOverlayText] = useState('');
  const [overlayImage, setOverlayImage] = useState(null);
  const [signature, setSignature] = useState(null);
  const [formInfo, setFormInfo] = useState([]);
  const [fields, setFields] = useState({});
  const [formBusy, setFormBusy] = useState(false);
  const [formFailed, setFormFailed] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [dropActive, setDropActive] = useState(false);
  const uploadRef = useRef(null);
  const dragFileRef = useRef(null);
  const dragPageRef = useRef(null);
  const resultUrlRef = useRef(null);
  const annotationsRef = useRef(annotations);
  const fieldsRef = useRef(fields);
  annotationsRef.current = annotations;
  fieldsRef.current = fields;
  const processingGeneration = useRef(0);
  const imageGeneration = useRef(0);
  const mounted = useRef(true);
  const primaryId = files[0]?.id;
  const previousPrimaryId = useRef(null);
  const supported = supportedToolIds.includes(toolId) && toolId !== 'protect-pdf';
  const editor = EDITOR_TOOLS.has(toolId);
  const multi = MULTI_TOOLS.has(toolId);
  const imagesOnly = toolId === 'images-to-pdf';
  const acceptsImages = imagesOnly || toolId === 'ocr-pdf';
  const accept = imagesOnly ? 'image/png,image/jpeg,image/webp' : acceptsImages ? 'application/pdf,image/png,image/jpeg,image/webp' : 'application/pdf';
  const pages = previews.find((item) => item.id === primaryId)?.pages || [];
  const page = pages.find((item) => item.page === activePage);
  const selected = annotations.find((item) => item.id === selectedId);
  const activeAnnotations = annotations.filter((item) => item.page0 === activePage);
  const title = tool?.[lang]?.name || tool?.en?.name || tool?.name || label('editor');
  const desc = tool?.[lang]?.desc || tool?.en?.desc || tool?.desc;
  const showError = useCallback((key) => setError(key), []);
  const setOption = (key, value) => setOptions((old) => ({ ...old, [key]: value }));
  const number = useCallback((value, digits = 0) => {
    try { return new Intl.NumberFormat(lang === 'zh' ? 'zh-CN' : lang, { maximumFractionDigits: digits }).format(value); }
    catch { return String(value); }
  }, [lang]);
  const clearResult = useCallback(() => {
    if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    resultUrlRef.current = null; setResult(null);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false; processingGeneration.current += 1; imageGeneration.current += 1;
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  // Any input edit invalidates the previous download, without ever fabricating a result.
  useEffect(() => { clearResult(); }, [files, options, annotations, fields, pageOrder, clearResult]);

  useEffect(() => {
    if (previousPrimaryId.current === primaryId) return;
    previousPrimaryId.current = primaryId;
    setAnnotations([]); setHistoryPast([]); setHistoryFuture([]); setSelectedId(null); setPageOrder([]); setActivePage(0);
    setFields({}); setFormInfo([]); setPageStructures([]); setTotalPages(0); setPreviewPassword(''); setPreviewFailed(false);
  }, [primaryId]);

  useEffect(() => {
    let disposed = false;
    const owned = [];
    setPreviews([]); setPreviewFailed(false);
    if (!files.length || !supported) { setPreviewBusy(false); return undefined; }
    setPreviewBusy(true);
    const render = async () => {
      for (const entry of files) {
        let list = [];
        try {
          if (isImage(entry.file) && !isPdf(entry.file)) {
            const url = URL.createObjectURL(entry.file);
            try {
              const dimensions = await new Promise((resolve, reject) => {
                const image = new Image(); image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
                image.onerror = reject; image.src = url;
              });
              list = [{ page: 0, url, ...dimensions }];
            } catch (cause) { URL.revokeObjectURL(url); throw cause; }
          } else {
            const progressive = [];
            const isPrimary = entry.id === files[0]?.id;
            list = await previewPages(entry.file, {
              scale: editor && isPrimary ? EDITOR_PREVIEW_SCALE : PREVIEW_SCALE,
              password: previewPassword || undefined,
              onPage: (pageItem, count) => {
                if (disposed) return;
                progressive.push(pageItem);
                if (isPrimary) {
                  setTotalPages(count);
                  setPreviews([...owned, { id: entry.id, pages: [...progressive] }]);
                }
              },
            });
          }
          const item = { id: entry.id, pages: list }; owned.push(item);
          if (disposed) { release([item]); return; }
          setPreviews([...owned]);
          if (entry.id === files[0]?.id) {
            setTotalPages(list.length);
            setPageOrder((old) => old.length ? old : list.map((p) => ({ id: uid(), page: p.page })));
            setActivePage((old) => list.some((p) => p.page === old) ? old : 0);
          }
        } catch (cause) {
          if (disposed) return;
          setPreviewFailed(true); setError(errorLabel(cause));
        }
      }
    };
    render().catch((cause) => { if (!disposed) { setPreviewFailed(true); setError(errorLabel(cause)); } })
      .finally(() => { if (!disposed) setPreviewBusy(false); });
    return () => { disposed = true; release(owned); };
  }, [files, previewPassword, supported, editor]);

  useEffect(() => {
    let disposed = false;
    setFormFailed(false);
    if (!editor || !files[0] || !isPdf(files[0].file)) { setFormBusy(false); setPageStructures([]); return undefined; }
    setFormBusy(true); setFormInfo([]); setFields({});
    Promise.allSettled([
      inspectForm(files[0].file),
      inspectPageStructure(files[0].file, { password: previewPassword || undefined }),
    ]).then(([formRes, structRes]) => {
      if (disposed) return;
      if (formRes.status === 'fulfilled') setFormInfo(Array.isArray(formRes.value) ? formRes.value : []);
      else if (toolId === 'fill-forms') setFormFailed(true);
      if (structRes.status === 'fulfilled') setPageStructures(Array.isArray(structRes.value) ? structRes.value : []);
    }).finally(() => { if (!disposed) setFormBusy(false); });
    return () => { disposed = true; };
  }, [primaryId, toolId, editor, previewPassword]);

  const addFiles = (input) => {
    if (busy || !supported) return;
    const incoming = Array.from(input || []);
    if (!incoming.length) return;
    if (incoming.some((file) => file.size > 100 * 1024 * 1024)) { setError('errorFileTooLarge'); return; }
    if (incoming.some((file) => !file.size || (imagesOnly ? !isImage(file) : !(isPdf(file) || (acceptsImages && isImage(file)))))) { setError('errorFileType'); return; }
    if (!multi && files.length + incoming.length !== 1) { setError('errorSingleFile'); return; }
    if (toolId === 'compare-pdf' && files.length + incoming.length > 2) { setError('errorCompareCount'); return; }
    setError(null); clearResult(); setFiles((old) => [...old, ...incoming.map((file) => ({ id: uid(), file }))]);
  };
  const reset = () => {
    if (busy) return;
    processingGeneration.current += 1; imageGeneration.current += 1;
    clearResult(); setFiles([]); setOptions(initialOptions(toolId)); setAnnotations([]); setHistoryPast([]); setHistoryFuture([]); setSelectedId(null);
    setPageOrder([]); setPageStructures([]); setTotalPages(0); setActivePage(0); setOverlayText(''); setOverlayImage(null); setSignature(null);
    setMode(initialMode(toolId)); setError(null); setProgress(0); setFields({}); setPreviewPassword('');
    if (uploadRef.current) uploadRef.current.value = '';
  };
  const uploadOverlayImage = (event) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file || busy) return;
    if (!isImage(file)) { setError('errorFileType'); return; }
    if (file.size > 100 * 1024 * 1024) { setError('errorFileTooLarge'); return; }
    const generation = ++imageGeneration.current;
    const reader = new FileReader();
    reader.onerror = () => { if (mounted.current && generation === imageGeneration.current) setError('errorInvalidPdf'); };
    reader.onload = () => {
      if (!mounted.current || generation !== imageGeneration.current) return;
      if (typeof reader.result !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/.test(reader.result)) { setError('errorFileType'); return; }
      setOverlayImage(reader.result); setMode('image'); setError(null);
    };
    const type = /^image\/(png|jpeg|webp)$/.test(file.type) ? file.type : /\.png$/i.test(file.name) ? 'image/png' : /\.webp$/i.test(file.name) ? 'image/webp' : 'image/jpeg';
    reader.readAsDataURL(new Blob([file], { type }));
  };

  const commitHistory = useCallback(() => {
    const snap = {
      annotations: annotationsRef.current.map((a) => ({ ...a })),
      fields: { ...fieldsRef.current },
    };
    setHistoryPast((past) => [...past.slice(-49), snap]);
    setHistoryFuture([]);
  }, []);

  const handleUndo = useCallback(() => {
    if (busy) return;
    setHistoryPast((past) => {
      if (!past.length) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((future) => [
        { annotations: annotationsRef.current.map((a) => ({ ...a })), fields: { ...fieldsRef.current } },
        ...future.slice(0, 49),
      ]);
      setAnnotations(previous.annotations);
      setFields(previous.fields);
      setSelectedId(null);
      return past.slice(0, -1);
    });
  }, [busy]);

  const handleRedo = useCallback(() => {
    if (busy) return;
    setHistoryFuture((future) => {
      if (!future.length) return future;
      const next = future[0];
      setHistoryPast((past) => [
        ...past.slice(-49),
        { annotations: annotationsRef.current.map((a) => ({ ...a })), fields: { ...fieldsRef.current } },
      ]);
      setAnnotations(next.annotations);
      setFields(next.fields);
      setSelectedId(null);
      return future.slice(1);
    });
  }, [busy]);

  const handleFieldChange = useCallback((name, value) => {
    if (busy) return;
    commitHistory();
    setFields((old) => ({ ...old, [name]: value }));
  }, [busy, commitHistory]);

  const updateAnnotation = useCallback((id, patch, record = false) => {
    if (busy) return;
    if (record) commitHistory();
    setAnnotations((old) => old.map((a) => {
      if (a.id !== id) return a;
      const next = { ...a, ...patch };
      next.x = clamp(Number(next.x) || 0, 0, 0.995); next.y = clamp(Number(next.y) || 0, 0, 0.995);
      next.w = clamp(Number(next.w) || 0.005, 0.005, 1 - next.x); next.h = clamp(Number(next.h) || 0.005, 0.005, 1 - next.y);
      return next;
    }));
  }, [busy, commitHistory]);

  const deleteAnnotation = useCallback((id, record = true) => {
    if (busy) return;
    if (record) commitHistory();
    setAnnotations((old) => old.filter((a) => a.id !== id));
    setSelectedId((cur) => (cur === id ? null : cur));
  }, [busy, commitHistory]);

  const createDirectText = useCallback((x = 0.1, y = 0.1, initialText = '', extra = {}) => {
    if (!page || busy) return null;
    commitHistory();
    const id = uid();
    const safeX = clamp(x, 0, 0.92);
    const safeY = clamp(y, 0, 0.94);
    const defaultW = Math.min(extra.w ?? 0.44, 1 - safeX);
    const defaultH = Math.min(extra.h ?? 0.065, 1 - safeY);
    const item = {
      id,
      page0: activePage,
      type: 'text',
      x: safeX,
      y: safeY,
      w: Math.max(0.08, defaultW),
      h: Math.max(0.035, defaultH),
      text: initialText,
      fontSize: Number(extra.fontSize ?? options.fontSize) || 16,
      color: extra.color || options.color || '#111827',
      fontFamily: extra.fontFamily || options.fontFamily || (lang === 'ar' ? 'arabic' : 'sans'),
      align: extra.align || options.align || 'auto',
      dir: extra.dir || options.dir || (lang === 'ar' ? 'rtl' : 'auto'),
      bgColor: extra.bgColor || null,
      allowOverflow: true,
    };
    setAnnotations((old) => [...old, item]);
    setSelectedId(id);
    setError(null);
    return item;
  }, [page, busy, commitHistory, activePage, options.fontSize, options.color, options.fontFamily, options.align, options.dir, lang]);

  const placeAnnotation = (x = 0.1, y = 0.1) => {
    if (!page || busy || mode === 'select' || mode === 'replace') return null;
    if (mode === 'text') {
      if (!overlayText.trim()) return createDirectText(x, y, '');
      return createDirectText(x, y, overlayText);
    }
    if (mode === 'sign' && !signature) { setError('signatureEmpty'); return null; }
    if (mode === 'image' && !overlayImage) { setError('errorImageRequired'); return null; }
    commitHistory();
    const id = uid(); const width = ['text', 'sign', 'image'].includes(mode) ? 0.45 : 0.25;
    const height = mode === 'image' ? 0.25 : mode === 'sign' ? 0.15 : 0.1;
    const item = {
      id, page0: activePage, type: mode, x: clamp(x, 0, 0.99), y: clamp(y, 0, 0.99),
      w: Math.min(width, 1 - clamp(x, 0, 0.99)), h: Math.min(height, 1 - clamp(y, 0, 0.99)),
      text: '', fontSize: Number(options.fontSize) || 16,
      color: mode === 'redact' ? '#000000' : mode === 'highlight' && options.color === '#111827' ? '#ffff00' : options.color,
      ...(['sign', 'image'].includes(mode) ? { dataUrl: mode === 'sign' ? signature : overlayImage } : {}),
    };
    setAnnotations((old) => [...old, item]); setSelectedId(id); setError(null); return item;
  };
  const deleteSelected = () => { if (selectedId) deleteAnnotation(selectedId, true); };

  const runProcess = async () => {
    if (busy || !supported) return;
    setError(null); clearResult();
    if (!files.length) { setError('errorNoFiles'); return; }
    if (toolId === 'compare-pdf' && files.length !== 2) { setError('errorCompareCount'); return; }
    if (toolId === 'unlock-pdf' && !options.authorized) { setError('errorUnauthorized'); return; }
    if (toolId === 'organize-pdf' && !pageOrder.length) { setError('errorEmptyResult'); return; }
    const generation = ++processingGeneration.current;
    setBusy(true); setProgress(0);
    try {
      const cleanAnnotations = annotations
        .filter((a) => a.type !== 'text' || String(a.text || '').trim().length > 0)
        .map(({ id, ...annotation }) => annotation);
      const output = await processPdf(toolId, files.map((entry) => entry.file), {
        ...options,
        ...(toolId === 'organize-pdf' ? { order: pageOrder.map((entry) => entry.page) } : {}),
        ...(editor ? { annotations: cleanAnnotations, fields } : {}),
      }, (value) => {
        if (mounted.current && generation === processingGeneration.current && Number.isFinite(value)) setProgress(clamp(value, 0, 1));
      });
      if (!mounted.current || generation !== processingGeneration.current) return;
      if (!(output?.blob instanceof Blob) || !output.blob.size || typeof output.filename !== 'string' || !output.filename) { setError('errorEmptyResult'); return; }
      let url;
      try { url = URL.createObjectURL(output.blob); } catch { setError('errorDownload'); return; }
      resultUrlRef.current = url;
      setResult({ ...output, url }); setProgress(1);
      // The visible download anchor is created only after the engine returns a real Blob.
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = output.filename;
        link.rel = 'noopener';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();
      } catch { /* Visible download anchor remains available. */ }
    } catch (cause) {
      if (mounted.current && generation === processingGeneration.current) setError(errorLabel(cause));
    } finally {
      if (mounted.current && generation === processingGeneration.current) setBusy(false);
    }
  };

  const renderFileControls = (entry, index) => <div className="flex shrink-0 flex-wrap items-center gap-1">
    {multi && <><IconButton label={`${label('moveUp')}: ${entry.file.name}`} disabled={busy || index === 0} onClick={() => setFiles((old) => moveItem(old, index, index - 1))}><ArrowUp className="h-4 w-4" aria-hidden="true" /></IconButton><IconButton label={`${label('moveDown')}: ${entry.file.name}`} disabled={busy || index === files.length - 1} onClick={() => setFiles((old) => moveItem(old, index, index + 1))}><ArrowDown className="h-4 w-4" aria-hidden="true" /></IconButton></>}
    <IconButton label={`${label('removeFile')}: ${entry.file.name}`} disabled={busy} onClick={() => { clearResult(); setFiles((old) => old.filter((item) => item.id !== entry.id)); setError(null); }}><Trash2 className="h-4 w-4" aria-hidden="true" /></IconButton>
  </div>;

  const modes = toolId === 'redact-pdf'
    ? ['select', 'redact']
    : toolId === 'add-text'
      ? ['select', 'text', 'replace']
      : toolId === 'sign-pdf'
        ? ['select', 'sign', 'text']
        : toolId === 'fill-forms'
          ? ['select', 'text', 'replace', 'sign', 'image']
          : ['select', 'text', 'replace', 'sign', 'image', 'highlight', 'rect'];
  const modeKeys = { select: 'selectOverlay', text: 'addText', replace: 'replaceOriginalText', image: 'addImage', sign: 'addSignature', highlight: 'addHighlight', rect: 'addRectangle', redact: 'addRedaction' };
  const selectedFieldValue = (field) => Object.prototype.hasOwnProperty.call(fields, field.name) ? fields[field.name] : field.value;
  const stats = result?.stats && typeof result.stats === 'object' ? result.stats : {};
  const statKeys = ['inputBytes', 'outputBytes', 'pages', 'reductionPercent', 'savedBytes', 'pagesCompared', 'changedPages', 'leftPages', 'rightPages', 'files'];
  const statEntries = statKeys.filter((key) => typeof stats[key] === 'number' && Number.isFinite(stats[key]));
  const canProcess = supported && files.length > 0 && !busy && (toolId !== 'compare-pdf' || files.length === 2) && (toolId !== 'unlock-pdf' || options.authorized) && (toolId !== 'organize-pdf' || (!previewBusy && pageOrder.length > 0)) && (!editor || (!previewBusy && !formBusy));

  return (
    <section className="mx-auto min-w-0 max-w-7xl px-3 py-8 sm:px-6 sm:py-12">
      <button type="button" onClick={() => navigate?.(`/${lang}`)} className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-300 focus-visible:ring-2 focus-visible:ring-blue-500"><ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />{label('backToTools')}</button>
      <header className="mb-7 min-w-0">
        <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        {desc && <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">{desc}</p>}
        <p className="mt-3 flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /><span>{label('localOnly')}</span></p>
      </header>

      {!supported ? <div className={panelClass}>
        <Notice>{label(toolId === 'protect-pdf' ? 'protectUnavailable' : 'pendingTool')}</Notice>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" data-testid="process" disabled className={buttonClass}>{legacy('processBtn', 'process')}</button>
          {toolId === 'protect-pdf' && (
            <a
              href={`/${lang}/tools/watermark-pdf`}
              onClick={(event) => { event.preventDefault(); navigate?.(`/${lang}/tools/watermark-pdf`); }}
              className="inline-flex min-h-10 items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {label('useWatermarkInstead')}
            </a>
          )}
        </div>
      </div> : <>
        {error && <div role="alert" className="mb-5 flex min-w-0 items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><div className="min-w-0 flex-1"><p className="text-sm font-bold">{label('error')}</p><p className="mt-1 break-words text-sm">{label(error)}</p></div>
          <IconButton label={label('dismissError')} onClick={() => setError(null)}><X className="h-4 w-4" aria-hidden="true" /></IconButton>
        </div>}

        <div className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-5">
            <div className={panelClass}>
              <div onDragOver={(event) => { event.preventDefault(); if (!busy && !dragFileRef.current && !dragPageRef.current) setDropActive(true); }}
                onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDropActive(false); }}
                onDrop={(event) => { event.preventDefault(); setDropActive(false); if (event.dataTransfer.files?.length) addFiles(event.dataTransfer.files); }}
                className={`min-w-0 rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${dropActive ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30' : 'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-950/40'}`}>
                <Upload className="mx-auto mb-3 h-8 w-8 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <h2 className="text-base font-semibold">{legacy('dropTitle', 'dropFiles')}</h2>
                <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">{label(acceptsImages ? 'imageDropHint' : 'dropHint')}</p>
                <input ref={uploadRef} type="file" data-testid="file-input" accept={accept} multiple={multi} disabled={busy || (!multi && files.length > 0)}
                  aria-label={label('chooseFiles')} onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }} className="sr-only" />
                <button type="button" onClick={() => uploadRef.current?.click()} disabled={busy || (!multi && files.length > 0) || (toolId === 'compare-pdf' && files.length >= 2)}
                  className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"><Plus className="h-4 w-4" aria-hidden="true" />{files.length ? legacy('addMore', 'addFiles') : legacy('selectBtn', 'chooseFiles')}</button>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{label('fileLimits')}</p>
              </div>
              {files.length > 0 && <div className="mt-5 min-w-0">
                <h2 className="mb-2 text-sm font-bold">{label('selectedFiles')} <span className="font-normal text-slate-500">({number(files.length)})</span></h2>
                {multi && <p className="mb-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{label(toolId === 'compare-pdf' ? 'compareCount' : imagesOnly ? 'imageOrder' : 'mergeOrder')}</p>}
                <ol className="min-w-0 space-y-2">
                  {files.map((entry, index) => <li key={entry.id} draggable={multi && !busy} title={multi ? label('dragFile') : undefined}
                    onDragStart={(event) => { if (!multi || busy) { event.preventDefault(); return; } dragFileRef.current = index; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', entry.id); }}
                    onDragOver={(event) => { if (dragFileRef.current !== null) event.preventDefault(); }}
                    onDrop={(event) => { if (dragFileRef.current === null || busy) return; event.preventDefault(); event.stopPropagation(); setFiles((old) => moveItem(old, dragFileRef.current, index)); dragFileRef.current = null; }}
                    onDragEnd={() => { dragFileRef.current = null; }} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950/40">
                    {multi ? <GripVertical className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /> : <FileText className="h-4 w-4 shrink-0 text-blue-500" aria-hidden="true" />}
                    <div className="min-w-0 flex-1"><p className="break-all text-sm font-medium">{entry.file.name}</p><p className="mt-0.5 text-xs text-slate-500">{label('inputBytes')}: {number(entry.file.size)}</p></div>
                    {renderFileControls(entry, index)}
                  </li>)}
                </ol>
              </div>}
            </div>

            {files.length > 0 && <div className={panelClass}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-bold">{label(editor ? 'editor' : 'preview')}</h2><span className="text-xs text-slate-500 dark:text-slate-400">{label('previewLimit')}</span></div>
              {previewBusy && <p role="status" className="mb-4 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{label('previewLoading')}</p>}
              {previewFailed && <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">{label('previewUnavailable')}</p>}
              {toolId === 'organize-pdf' && <div className="mb-4 space-y-3"><p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{label('organizeHelp')}</p><button type="button" disabled={busy || previewBusy} onClick={() => setPageOrder(pages.map((p) => ({ id: uid(), page: p.page })))} className={buttonClass}><RotateCcw className="h-4 w-4" aria-hidden="true" />{label('restorePages')}</button>{!pageOrder.length && !previewBusy && <p className="text-sm text-slate-500">{label('noPages')}</p>}</div>}
              {editor && page && <>
                <DirectPdfEditor
                  toolId={toolId}
                  pages={pages}
                  totalPages={totalPages}
                  pageStructures={pageStructures}
                  activePage={activePage}
                  setActivePage={setActivePage}
                  annotations={annotations}
                  selectedId={selectedId}
                  setSelectedId={setSelectedId}
                  mode={mode}
                  setMode={setMode}
                  modes={modes}
                  modeKeys={modeKeys}
                  options={options}
                  setOption={setOption}
                  overlayText={overlayText}
                  setOverlayText={setOverlayText}
                  fields={fields}
                  onFieldChange={handleFieldChange}
                  formInfo={formInfo}
                  placeAnnotation={placeAnnotation}
                  updateAnnotation={updateAnnotation}
                  deleteAnnotation={deleteAnnotation}
                  commitHistory={commitHistory}
                  canUndo={historyPast.length > 0}
                  canRedo={historyFuture.length > 0}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onSavePdf={runProcess}
                  canSave={canProcess}
                  busy={busy}
                  result={result}
                  label={label}
                  number={number}
                  lang={lang}
                  onDirectTextCreate={createDirectText}
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{label('placeHelp')}</p>
                  <button type="button" disabled={busy || mode === 'select' || mode === 'replace'} onClick={() => placeAnnotation()} className={buttonClass}><Plus className="h-4 w-4" aria-hidden="true" />{label('placeOnPage')}</button>
                </div>
                {toolId === 'redact-pdf' && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{label('redactionPreview')}</p>}
                <div className="mt-4 min-w-0"><h3 className="mb-2 text-sm font-semibold">{label('overlayList')}</h3>{!activeAnnotations.length ? <p className="text-xs text-slate-500">{label('noOverlays')}</p> : <div className="flex flex-wrap gap-2">{activeAnnotations.map((a, index) => <button type="button" key={a.id} disabled={busy} onClick={() => setSelectedId(a.id)} aria-pressed={selectedId === a.id} className={`${buttonClass} ${selectedId === a.id ? 'border-blue-500 text-blue-700 dark:text-blue-300' : ''}`}>{number(index + 1)}. {label(modeKeys[a.type])}</button>)}</div>}</div>
              </>}

              {!editor && <div className="min-w-0 space-y-5">
                {(toolId === 'organize-pdf' ? [{ id: primaryId, pages: pageOrder.map((entry) => ({ ...pages.find((p) => p.page === entry.page), orderId: entry.id })).filter((p) => p.url) }] : previews).map((group, groupIndex) => <div key={group.id} className="min-w-0">
                  {files.length > 1 && <h3 className="mb-2 break-all text-xs font-semibold text-slate-500">{files.find((entry) => entry.id === group.id)?.file.name}</h3>}
                  <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                    {group.pages.map((p, index) => <div key={p.orderId || p.page} draggable={toolId === 'organize-pdf' && !busy} title={toolId === 'organize-pdf' ? label('dragPage') : undefined}
                      onDragStart={(event) => { if (toolId !== 'organize-pdf' || busy) { event.preventDefault(); return; } dragPageRef.current = index; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', p.orderId); }}
                      onDragOver={(event) => { if (dragPageRef.current !== null) event.preventDefault(); }}
                      onDrop={(event) => { if (dragPageRef.current === null || busy) return; event.preventDefault(); event.stopPropagation(); setPageOrder((old) => moveItem(old, dragPageRef.current, index)); dragPageRef.current = null; }}
                      onDragEnd={() => { dragPageRef.current = null; }} className={`min-w-0 rounded-xl border p-2 ${editor && activePage === p.page && groupIndex === 0 ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40' : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/40'}`}>
                      <button type="button" disabled={busy || !editor} onClick={() => { setActivePage(p.page); setSelectedId(null); }} aria-label={`${label('selectPage')} ${number(p.page + 1)}`} className="block w-full min-w-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-default">
                        <img src={p.url} loading="lazy" draggable={false} alt={`${label('page')} ${number(p.page + 1)}`} className="mx-auto h-32 max-w-full rounded bg-white object-contain sm:h-40" />
                      </button>
                      <p className="mt-2 text-center text-xs font-medium">{label('page')} {number(p.page + 1)}</p>
                      {toolId === 'organize-pdf' && <div className="mt-2 flex flex-wrap justify-center gap-1">
                        <IconButton label={`${label('moveUp')}: ${label('page')} ${number(p.page + 1)}`} disabled={busy || index === 0} onClick={() => setPageOrder((old) => moveItem(old, index, index - 1))}><ArrowUp className="h-3 w-3" aria-hidden="true" /></IconButton>
                        <IconButton label={`${label('moveDown')}: ${label('page')} ${number(p.page + 1)}`} disabled={busy || index === pageOrder.length - 1} onClick={() => setPageOrder((old) => moveItem(old, index, index + 1))}><ArrowDown className="h-3 w-3" aria-hidden="true" /></IconButton>
                        <IconButton label={`${label('duplicatePage')}: ${number(p.page + 1)}`} disabled={busy || pageOrder.length >= 200} onClick={() => setPageOrder((old) => [...old.slice(0, index + 1), { id: uid(), page: p.page }, ...old.slice(index + 1)])}><Copy className="h-3 w-3" aria-hidden="true" /></IconButton>
                        <IconButton label={`${label('removePage')}: ${number(p.page + 1)}`} disabled={busy} onClick={() => setPageOrder((old) => old.filter((entry) => entry.id !== p.orderId))}><Trash2 className="h-3 w-3" aria-hidden="true" /></IconButton>
                      </div>}
                    </div>)}
                  </div>
                </div>)}
              </div>}
            </div>}
          </div>

          <div className="min-w-0 space-y-5">
            <fieldset disabled={busy} className={`${panelClass} space-y-4`}>
              <h2 className="text-base font-bold">{label('options')}</h2>
              {RANGE_TOOLS.has(toolId) && <Field title={label('range')} help={label(toolId === 'delete-pages' ? 'deleteRangeHelp' : 'rangeHelp')}><input data-testid="range" type="text" value={options.range} onChange={(event) => setOption('range', event.target.value)} placeholder={label('rangePlaceholder')} className={inputClass} disabled={options.splitAll && toolId === 'split-pdf'} /></Field>}
              {toolId === 'split-pdf' && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={options.splitAll} onChange={(event) => setOption('splitAll', event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-blue-600" /><span>{label('splitAll')}</span></label>}
              {toolId === 'rotate-pdf' && <Field title={label('angle')}><select value={options.angle} onChange={(event) => setOption('angle', Number(event.target.value))} className={inputClass}>{[90, 180, 270].map((angle) => <option key={angle} value={angle}>{label(`angle${angle}`)}</option>)}</select></Field>}
              {['compress-pdf', 'pdf-to-images'].includes(toolId) && <Field title={`${label('quality')}: ${number(options.quality, 2)}`}><input type="range" min="0.1" max="1" step="0.05" value={options.quality} onChange={(event) => setOption('quality', Number(event.target.value))} className="w-full accent-blue-600" /></Field>}
              {toolId === 'pdf-to-images' && <Field title={label('imageFormat')}><select value={options.format} onChange={(event) => setOption('format', event.target.value)} className={inputClass}><option value="png">{label('formatPng')}</option><option value="jpg">{label('formatJpg')}</option></select></Field>}
              {editor && <>
                <Notice>{label('editLimit')}</Notice>
                {modes.includes('text') && <Field title={label('text')}><textarea value={selected?.type === 'text' ? selected.text : overlayText} onChange={(event) => { setOverlayText(event.target.value); if (selected?.type === 'text') updateAnnotation(selected.id, { text: event.target.value }); }} placeholder={label('textPlaceholder')} rows={3} className={inputClass} /></Field>}
                {toolId !== 'redact-pdf' && <div className="grid min-w-0 grid-cols-2 gap-3"><Field title={label('fontSize')}><input type="number" min="1" max="1000" value={selected?.fontSize ?? options.fontSize} onChange={(event) => { setOption('fontSize', event.target.value); if (selected) updateAnnotation(selected.id, { fontSize: Number(event.target.value) || 1 }); }} className={inputClass} /></Field><Field title={label('color')}><input type="color" value={selected?.color || options.color} onChange={(event) => { setOption('color', event.target.value); if (selected) updateAnnotation(selected.id, { color: event.target.value }); }} className={`${inputClass} h-10 p-1`} /></Field></div>}
                {modes.includes('image') && <Field title={label('uploadImage')}><input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadOverlayImage} className={`${inputClass} file:me-2 file:border-0 file:bg-blue-50 file:text-blue-700`} />{overlayImage && <><img src={overlayImage} alt={label('addImage')} className="h-16 max-w-full object-contain" /><span className="block text-xs text-blue-700 dark:text-blue-300">{label('imageReady')}</span></>}</Field>}
                {modes.includes('sign') && <><SignaturePad key={`${toolId}-${primaryId || 'empty'}`} label={label} onChange={setSignature} onError={showError} disabled={busy} />{signature && <img src={signature} alt={label('addSignature')} className="h-16 w-full rounded bg-white object-contain" />}<Notice>{label('signatureLimit')}</Notice></>}
                {selected && <div className="min-w-0 space-y-3 rounded-xl border border-blue-200 p-3 dark:border-blue-800"><h3 className="text-sm font-semibold">{label('selectedOverlay')}: {label(modeKeys[selected.type])}</h3><div className="grid min-w-0 grid-cols-2 gap-3">{[['x', 'positionX'], ['y', 'positionY'], ['w', 'width'], ['h', 'height']].map(([key, text]) => <Field key={key} title={label(text)}><input type="number" min={key === 'w' || key === 'h' ? '0.5' : '0'} max="100" step="0.5" value={Math.round(selected[key] * 10000) / 100} onChange={(event) => updateAnnotation(selected.id, { [key]: Number(event.target.value) / 100 })} className={inputClass} /></Field>)}</div><button type="button" onClick={deleteSelected} className={`${buttonClass} text-red-600 dark:text-red-300`}><Trash2 className="h-4 w-4" aria-hidden="true" />{label('deleteOverlay')}</button></div>}
              </>}
              {(toolId === 'fill-forms' || (editor && formInfo.length > 0)) && <div className="min-w-0 space-y-3"><h3 className="text-sm font-bold">{label('forms')}</h3>{formBusy && <p role="status" className="text-xs text-slate-500">{label('formLoading')}</p>}{formFailed && <Notice>{label('formInspectionFailed')}</Notice>}{!formBusy && !formInfo.length && <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{label('noFormFields')} {label('formOverlay')}</p>}{formInfo.map((field, index) => {
                const value = selectedFieldValue(field); const change = (next) => handleFieldChange(field.name, next);
                if (field.type === 'checkbox') return <label key={field.name} className="flex min-w-0 items-start gap-2 text-sm"><input type="checkbox" checked={Boolean(value)} onChange={(event) => change(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-blue-600" /><span className="break-all">{field.name}</span></label>;
                if (field.type === 'text') return <Field key={field.name} title={field.name}><input type="text" value={value ?? ''} onChange={(event) => change(event.target.value)} className={inputClass} /></Field>;
                if (['select', 'dropdown', 'option-list', 'radio'].includes(field.type)) return <Field key={field.name} title={field.name}><select value={Array.isArray(value) ? value[0] || '' : value || ''} onChange={(event) => change(event.target.value)} className={inputClass}><option value="">{label('chooseOption')}</option>{(field.options || []).map((choice) => <option key={choice} value={choice}>{choice}</option>)}</select></Field>;
                return <p key={`${field.name}-${index}`} className="break-words text-xs text-slate-500">{field.name}: {label('formUnsupported')}</p>;
              })}<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={options.flatten} onChange={(event) => setOption('flatten', event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-blue-600" /><span>{label('flattenForms')}</span></label></div>}
              {toolId === 'watermark-pdf' && <><Field title={label('watermarkText')}><input value={options.text} onChange={(event) => setOption('text', event.target.value)} placeholder={label('watermarkPlaceholder')} className={inputClass} /></Field><Field title={`${label('opacity')}: ${number(options.opacity, 2)}`}><input type="range" min="0.01" max="1" step="0.01" value={options.opacity} onChange={(event) => setOption('opacity', Number(event.target.value))} className="w-full accent-blue-600" /></Field></>}
              {toolId === 'page-numbers' && <><Field title={label('pageNumberStart')}><input type="number" min="0" max="1000000" step="1" value={options.start} onChange={(event) => setOption('start', event.target.value)} className={inputClass} /></Field><Field title={label('numberPosition')}><select value={options.position} onChange={(event) => setOption('position', event.target.value)} className={inputClass}>{[['bottom-left', 'bottomLeft'], ['bottom-center', 'bottomCenter'], ['bottom-right', 'bottomRight'], ['top-left', 'topLeft'], ['top-center', 'topCenter'], ['top-right', 'topRight']].map(([value, key]) => <option value={value} key={value}>{label(key)}</option>)}</select></Field></>}
              {['watermark-pdf', 'page-numbers'].includes(toolId) && <div className="grid min-w-0 grid-cols-2 gap-3"><Field title={label('fontSize')}><input type="number" min="1" max="1000" value={options.fontSize} onChange={(event) => setOption('fontSize', event.target.value)} className={inputClass} /></Field><Field title={label('color')}><input type="color" value={options.color} onChange={(event) => setOption('color', event.target.value)} className={`${inputClass} h-10 p-1`} /></Field></div>}
              {toolId === 'metadata-pdf' && <><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={options.remove} onChange={(event) => setOption('remove', event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-blue-600" /><span>{label('removeMetadata')}</span></label>{[['title', 'metadataTitle'], ['author', 'metadataAuthor'], ['subject', 'metadataSubject'], ['keywords', 'metadataKeywords']].map(([key, text]) => <Field key={key} title={label(text)}><input value={options[key]} disabled={options.remove} onChange={(event) => setOption(key, event.target.value)} className={inputClass} /></Field>)}</>}
              {toolId === 'crop-pdf' && <div className="min-w-0 space-y-3"><h3 className="text-sm font-semibold">{label('cropMargins')}</h3><div className="grid min-w-0 grid-cols-2 gap-3">{[['left', 'cropLeft'], ['top', 'cropTop'], ['right', 'cropRight'], ['bottom', 'cropBottom']].map(([key, text]) => <Field key={key} title={label(text)}><input type="number" min="0" step="1" value={options.crop[key]} onChange={(event) => setOption('crop', { ...options.crop, [key]: event.target.value })} className={inputClass} /></Field>)}</div></div>}
              {toolId === 'insert-blank' && <><Field title={label('blankCount')}><input type="number" min="1" max="200" step="1" value={options.count} onChange={(event) => setOption('count', event.target.value)} className={inputClass} /></Field><Field title={label('blankPosition')} help={label('blankPositionHelp')}><input type="number" min="1" max={pages.length ? pages.length + 1 : undefined} step="1" value={options.position} onChange={(event) => setOption('position', event.target.value)} className={inputClass} /></Field></>}
              {toolId === 'ocr-pdf' && <Field title={label('ocrLanguage')}><select value={options.ocrLang} onChange={(event) => setOption('ocrLang', event.target.value)} className={inputClass}>{[['eng', 'ocrEnglish'], ['spa', 'ocrSpanish'], ['fra', 'ocrFrench'], ['ara', 'ocrArabic'], ['hin', 'ocrHindi'], ['chi_sim', 'ocrChinese']].map(([value, text]) => <option key={value} value={value}>{label(text)}</option>)}</select></Field>}
              {!imagesOnly && <><Field title={label('password')}><input type="password" autoComplete="off" value={options.password} onChange={(event) => setOption('password', event.target.value)} placeholder={label('passwordPlaceholder')} className={inputClass} /></Field><button type="button" disabled={!files.length || previewBusy} onClick={() => { setError(null); setPreviewPassword(options.password); }} className={buttonClass}>{label('retryPreview')}</button></>}
              {toolId === 'unlock-pdf' && <label className="flex items-start gap-2 text-sm"><input type="checkbox" data-testid="authorized" checked={options.authorized} onChange={(event) => setOption('authorized', event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-blue-600" /><span>{label('authorized')}</span></label>}
              {['compress-pdf', 'redact-pdf', 'unlock-pdf', 'flatten-pdf', 'repair-pdf', 'ocr-pdf', 'compare-pdf', 'extract-text', 'pdf-to-markdown', 'extract-images', 'images-to-pdf', 'crop-pdf', 'metadata-pdf', 'watermark-pdf', 'page-numbers', 'merge-pdf'].includes(toolId) && <Notice>{label(warningKey(toolId))}</Notice>}
            </fieldset>
            <div className={`${panelClass} space-y-3`}>
              <button type="button" data-testid="process" onClick={runProcess} disabled={!canProcess} className="flex min-h-12 w-full min-w-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/15 hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{busy ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" /> : <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />}<span className="min-w-0 break-words">{busy ? legacy('processing', 'processing') : legacy('processBtn', 'process')}</span></button>
              {busy && <div role="status" aria-live="polite" className="space-y-2"><p className="text-xs text-slate-500 dark:text-slate-400">{legacy('processing', 'processing')} {number(progress * 100)}%</p><progress max="1" value={progress} aria-label={label('processing')} className="h-2 w-full accent-blue-600" /></div>}
              <button type="button" onClick={reset} disabled={busy || !files.length} className={`${buttonClass} w-full`}><RotateCcw className="h-4 w-4" aria-hidden="true" />{legacy('reset', 'reset')}</button>
            </div>
          </div>
        </div>

        {result?.url && <div className={`${panelClass} mt-6`}>
          <h2 className="text-lg font-bold">{label('result')}</h2>
          <p role="status" aria-live="polite" className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">{legacy('done', 'done')}</p>
          <p className="mt-2 break-all text-sm text-slate-500 dark:text-slate-400">{result.filename}</p>
          <a href={result.url} download={result.filename} data-testid="download" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500"><Download className="h-4 w-4" aria-hidden="true" />{legacy('downloadAgain', 'download')}</a>
          {statEntries.length > 0 && <dl className="mt-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{statEntries.map((key) => <div key={key} className="min-w-0 rounded-lg bg-slate-50 p-3 dark:bg-slate-950/50"><dt className="text-xs text-slate-500 dark:text-slate-400">{label(key === 'files' ? 'resultFiles' : key)}</dt><dd className="mt-1 break-all text-sm font-semibold">{number(stats[key], key === 'reductionPercent' ? 2 : 0)}</dd></div>)}</dl>}
          {(stats.rasterized || (Array.isArray(stats.warnings) && stats.warnings.length > 0)) && <div className="mt-4"><Notice>{label(warningKey(toolId, stats))}</Notice></div>}
          {typeof result.text === 'string' && result.text && <div className="mt-5 min-w-0"><h3 className="text-sm font-semibold">{label('resultText')}</h3><pre dir="auto" className="mt-2 max-h-96 min-w-0 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-950/50">{result.text}</pre></div>}
        </div>}
      </>}
    </section>
  );
}
