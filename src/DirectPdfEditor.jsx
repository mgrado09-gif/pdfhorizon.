import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Undo2, Redo2, ZoomIn, ZoomOut, Maximize2, AlignLeft, AlignCenter, AlignRight,
  Trash2, Move, ChevronLeft, ChevronRight, Save, Download, Type, MousePointer2,
  PenTool, Image as ImageIcon, Highlighter, Square, Eraser, Replace, Info,
  ArrowRightLeft, Loader2, Check,
} from 'lucide-react';
import { FONT_STACKS } from '../pdf/helpers.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const RTL_RE = /[\u0590-\u08ff\ufb1d-\ufeff]/;

const MODE_ICONS = {
  select: MousePointer2,
  text: Type,
  replace: Replace,
  sign: PenTool,
  image: ImageIcon,
  highlight: Highlighter,
  rect: Square,
  redact: Eraser,
};

export default function DirectPdfEditor({
  toolId,
  pages,
  totalPages,
  pageStructures,
  activePage,
  setActivePage,
  annotations,
  selectedId,
  setSelectedId,
  mode,
  setMode,
  modes,
  modeKeys,
  options,
  setOption,
  overlayText,
  setOverlayText,
  fields,
  onFieldChange,
  formInfo,
  placeAnnotation,
  updateAnnotation,
  deleteAnnotation,
  commitHistory,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSavePdf,
  canSave,
  busy,
  result,
  label,
  number,
  lang,
  onSelectTextBlock,
  onDirectTextCreate,
}) {
  const [zoom, setZoom] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [surfaceWidth, setSurfaceWidth] = useState(0);
  const [keyboardInset, setKeyboardInset] = useState(0);

  const surfaceRef = useRef(null);
  const viewportWrapRef = useRef(null);
  const textareaRefs = useRef(new Map());
  const widgetRefs = useRef(new Map());
  const dragRef = useRef(null);
  const pinchRef = useRef(null);
  const activeInputRef = useRef(null);

  const page = pages.find((item) => item.page === activePage);
  const structure = pageStructures?.find((item) => item.page0 === activePage);
  const activeAnnotations = useMemo(
    () => annotations.filter((item) => item.page0 === activePage),
    [annotations, activePage],
  );
  const selected = useMemo(
    () => annotations.find((item) => item.id === selectedId) || null,
    [annotations, selectedId],
  );

  // Measure rendered page width to scale text accurately (WYSIWYG matching PDF export)
  useEffect(() => {
    const node = surfaceRef.current;
    if (!node) return undefined;
    const measure = () => setSurfaceWidth(node.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(node);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [page?.url, zoom]);

  // Mobile virtual keyboard visibility handling (Android Chrome & iOS Safari)
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const handleViewportChange = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setKeyboardInset(kb > 80 ? kb : 0);
      if (kb > 80 && activeInputRef.current) {
        try {
          activeInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        } catch { /* ignore scroll errors */ }
      }
    };
    vv.addEventListener('resize', handleViewportChange);
    vv.addEventListener('scroll', handleViewportChange);
    return () => {
      vv.removeEventListener('resize', handleViewportChange);
      vv.removeEventListener('scroll', handleViewportChange);
    };
  }, []);

  // Keyboard shortcuts: Ctrl/Cmd+Z for Undo, Ctrl/Cmd+Y or Shift+Z for Redo
  useEffect(() => {
    const onKeyDown = (event) => {
      if (busy) return;
      const targetTag = event.target?.tagName;
      const inEditable = targetTag === 'TEXTAREA' || targetTag === 'INPUT' || targetTag === 'SELECT';
      if ((event.metaKey || event.ctrlKey) && !inEditable) {
        if (event.key.toLowerCase() === 'z' && !event.shiftKey && canUndo) {
          event.preventDefault();
          onUndo();
        } else if ((event.key.toLowerCase() === 'y' || (event.key.toLowerCase() === 'z' && event.shiftKey)) && canRedo) {
          event.preventDefault();
          onRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, canUndo, canRedo, onUndo, onRedo]);

  // Auto-clean empty direct-text box when user leaves it
  const prevEditingRef = useRef(null);
  useEffect(() => {
    const prevId = prevEditingRef.current;
    prevEditingRef.current = editingId;
    if (prevId && prevId !== editingId) {
      const prevAnn = annotations.find((a) => a.id === prevId);
      if (prevAnn && prevAnn.type === 'text' && !String(prevAnn.text || '').trim()) {
        deleteAnnotation(prevId, false);
      }
    }
  }, [editingId, annotations, deleteAnnotation]);

  // Clear editing state when switching pages
  useEffect(() => {
    setEditingId(null);
  }, [activePage]);

  const pdfWidth = page?.pdfWidth || page?.width || 612;
  const pdfHeight = page?.pdfHeight || page?.height || 792;
  const pxScale = (surfaceWidth || pdfWidth) / pdfWidth;

  const pointerPoint = (clientX, clientY) => {
    const box = surfaceRef.current?.getBoundingClientRect();
    if (!box?.width || !box?.height) return { x: 0.1, y: 0.1 };
    return {
      x: clamp((clientX - box.left) / box.width, 0, 1),
      y: clamp((clientY - box.top) / box.height, 0, 1),
    };
  };

  const focusAnnotationTextarea = useCallback((id) => {
    const el = textareaRefs.current.get(id);
    if (!el) return;
    activeInputRef.current = el;
    el.focus({ preventScroll: false });
    try {
      const len = el.value.length;
      el.setSelectionRange(len, len);
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } catch { /* ignore */ }
  }, []);

  // Synchronous creation + focus inside user gesture so Android & iOS open the keyboard immediately
  const createAndFocusDirectText = useCallback((x, y, initialText = '', extra = {}) => {
    let created = null;
    flushSync(() => {
      created = onDirectTextCreate(x, y, initialText, extra);
      if (created) {
        setSelectedId(created.id);
        setEditingId(created.id);
      }
    });
    if (created) {
      focusAnnotationTextarea(created.id);
    }
    return created;
  }, [onDirectTextCreate, setSelectedId, focusAnnotationTextarea]);

  const autoGrowTextarea = useCallback((annotation, el) => {
    if (!el || !surfaceRef.current) return;
    const boxHeight = surfaceRef.current.getBoundingClientRect().height;
    if (!boxHeight) return;
    const neededH = clamp((el.scrollHeight + 8) / boxHeight, 0.04, 1 - annotation.y);
    if (neededH > annotation.h + 0.004) {
      updateAnnotation(annotation.id, { h: neededH }, false);
    }
  }, [updateAnnotation]);

  const handleSurfacePointerDown = (event) => {
    if (busy || event.button > 0 || event.target !== event.currentTarget) return;
    const p = pointerPoint(event.clientX, event.clientY);

    if (mode === 'select' || mode === 'replace' || mode === 'text') {
      if (mode !== 'text') {
        setSelectedId(null);
        setEditingId(null);
      }
      return;
    }

    event.preventDefault();
    const item = placeAnnotation(p.x, p.y);
    if (item && ['rect', 'highlight', 'redact'].includes(mode)) {
      event.currentTarget.setPointerCapture?.(event.pointerId);
      dragRef.current = { kind: 'draw', id: item.id, pointerId: event.pointerId, start: p };
    }
  };

  // Tap/Click directly on the page opens & focuses the inline textarea reliably on Android, iOS & Desktop
  const handleSurfaceClick = (event) => {
    if (busy || event.target !== event.currentTarget) return;
    if (mode !== 'text') return;
    const p = pointerPoint(event.clientX, event.clientY);
    if (overlayText.trim()) {
      const placed = createAndFocusDirectText(p.x, p.y, overlayText);
      if (placed) setOverlayText('');
    } else {
      createAndFocusDirectText(p.x, p.y, '');
    }
  };

  const handleOverlayPointerDown = (event, annotation, kind = 'move') => {
    if (busy || event.button > 0) return;
    event.stopPropagation();
    event.preventDefault();
    commitHistory();
    setSelectedId(annotation.id);
    if (kind === 'move' || kind === 'resize') setEditingId(null);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      kind,
      id: annotation.id,
      pointerId: event.pointerId,
      start: pointerPoint(event.clientX, event.clientY),
      original: { ...annotation },
    };
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || busy || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    const p = pointerPoint(event.clientX, event.clientY);
    const dx = p.x - drag.start.x;
    const dy = p.y - drag.start.y;
    if (drag.kind === 'draw') {
      if (Math.abs(dx) + Math.abs(dy) < 0.005) return;
      updateAnnotation(drag.id, {
        x: Math.min(drag.start.x, p.x),
        y: Math.min(drag.start.y, p.y),
        w: Math.max(0.005, Math.abs(dx)),
        h: Math.max(0.005, Math.abs(dy)),
      }, false);
    } else if (drag.kind === 'resize') {
      updateAnnotation(drag.id, { w: drag.original.w + dx, h: drag.original.h + dy }, false);
    } else {
      updateAnnotation(drag.id, {
        x: clamp(drag.original.x + dx, 0, 1 - drag.original.w),
        y: clamp(drag.original.y + dy, 0, 1 - drag.original.h),
      }, false);
    }
  };

  const handlePointerEnd = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  // Pinch-to-zoom support on smartphones & tablets
  const handleTouchStart = (event) => {
    if (event.touches.length === 2) {
      const [a, b] = event.touches;
      pinchRef.current = {
        dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        startZoom: zoom,
      };
    }
  };
  const handleTouchMove = (event) => {
    if (event.touches.length === 2 && pinchRef.current) {
      const [a, b] = event.touches;
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinchRef.current.dist > 10) {
        const next = clamp(Math.round((pinchRef.current.startZoom * (dist / pinchRef.current.dist)) * 20) / 20, 0.5, 2.5);
        setZoom(next);
      }
    }
  };
  const handleTouchEnd = () => {
    pinchRef.current = null;
  };

  // Collect navigable writing targets (interactive form fields + text boxes on current page)
  const focusTargets = useMemo(() => {
    const widgetTargets = (structure?.widgets || [])
      .filter((w) => !w.readOnly && ['text', 'checkbox', 'dropdown', 'option-list', 'radio'].includes(w.type))
      .sort((a, b) => (Math.abs(a.y - b.y) > 0.015 ? a.y - b.y : a.x - b.x))
      .map((w) => ({ kind: 'widget', id: w.id, y: w.y, x: w.x }));
    const textTargets = activeAnnotations
      .filter((a) => a.type === 'text')
      .sort((a, b) => (Math.abs(a.y - b.y) > 0.015 ? a.y - b.y : a.x - b.x))
      .map((a) => ({ kind: 'annotation', id: a.id, y: a.y, x: a.x }));
    return [...widgetTargets, ...textTargets];
  }, [structure?.widgets, activeAnnotations]);

  const jumpFocus = (step) => {
    if (!focusTargets.length) return;
    const currentId = editingId || selectedId || activeInputRef.current?.dataset?.widgetId;
    const idx = focusTargets.findIndex((item) => item.id === currentId);
    const nextIdx = idx === -1 ? 0 : (idx + step + focusTargets.length) % focusTargets.length;
    const target = focusTargets[nextIdx];
    if (target.kind === 'widget') {
      const el = widgetRefs.current.get(target.id);
      if (el) {
        activeInputRef.current = el;
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else {
      flushSync(() => {
        setSelectedId(target.id);
        setEditingId(target.id);
      });
      focusAnnotationTextarea(target.id);
    }
  };

  // Current typography properties (selected annotation or global default options)
  const curFontFamily = selected?.fontFamily || options.fontFamily || (lang === 'ar' ? 'arabic' : 'sans');
  const curFontSize = Number(selected?.fontSize ?? options.fontSize) || 16;
  const curColor = selected?.color || options.color || '#111827';
  const curAlign = selected?.align || options.align || 'auto';
  const curDir = selected?.dir || options.dir || (lang === 'ar' ? 'rtl' : 'auto');

  const applyStyle = (patch) => {
    Object.entries(patch).forEach(([k, v]) => setOption(k, v));
    if (selected) {
      commitHistory();
      updateAnnotation(selected.id, patch, false);
    }
  };

  const countByPage = useMemo(() => {
    const map = new Map();
    for (const a of annotations) {
      if (a.type === 'text' && !String(a.text || '').trim()) continue;
      map.set(a.page0, (map.get(a.page0) || 0) + 1);
    }
    return map;
  }, [annotations]);

  const fieldValueFor = (widget) => {
    if (Object.prototype.hasOwnProperty.call(fields, widget.name)) return fields[widget.name];
    const meta = formInfo?.find((f) => f.name === widget.name);
    return meta ? meta.value : (widget.type === 'checkbox' ? false : '');
  };

  const baseBtn = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition';
  const toolBtn = `${baseBtn} border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800`;
  const activeToolBtn = `${baseBtn} border-blue-600 bg-blue-600 text-white shadow-sm hover:bg-blue-700 dark:border-blue-500 dark:bg-blue-600 dark:text-white`;

  const hasWidgetsOnPage = (structure?.widgets || []).some((w) => !w.readOnly && ['text', 'checkbox', 'dropdown', 'option-list', 'radio'].includes(w.type));
  const isScannedPage = Boolean(structure?.isScanned);

  if (!page) return null;

  return (
    <div className="min-w-0 space-y-3" style={{ paddingBottom: keyboardInset ? `${keyboardInset}px` : undefined }}>
      {/* COMPACT STICKY ACTION BAR ON MOBILE + FULL STICKY TOOLBAR ON DESKTOP */}
      <div className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-2.5 py-2 shadow-sm md:hidden">
        <div className="flex items-center gap-1">
          <button type="button" disabled={busy || !canUndo} onClick={onUndo} title={label('undo')} aria-label={label('undo')} className={toolBtn}>
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button type="button" disabled={busy || !canRedo} onClick={onRedo} title={label('redo')} aria-label={label('redo')} className={toolBtn}>
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button type="button" disabled={zoom <= 0.6} onClick={() => setZoom((z) => clamp(Math.round((z - 0.25) * 100) / 100, 0.5, 2.5))} aria-label={label('zoomOut')} className={toolBtn}>
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button type="button" disabled={zoom >= 2.5} onClick={() => setZoom((z) => clamp(Math.round((z + 0.25) * 100) / 100, 0.5, 2.5))} aria-label={label('zoomIn')} className={toolBtn}>
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canSave}
            onClick={onSavePdf}
            className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed transition"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{label('savePdf')}</span>
          </button>
          {result?.url && (
            <a
              href={result.url}
              download={result.filename}
              className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {/* FULL EDITOR TOOLBAR (scrolls naturally on mobile so PDF page stays spacious; sticky on desktop) */}
      <div className="md:sticky md:top-16 z-20 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-2.5 shadow-sm space-y-2.5">
        {/* Row 1: Primary modes + Undo/Redo + Save/Download */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label={label('placementMode')}>
            {modes.map((m) => {
              const Icon = MODE_ICONS[m] || Type;
              const isActive = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  data-testid={`mode-${m}`}
                  disabled={busy}
                  aria-pressed={isActive}
                  onClick={() => {
                    setMode(m);
                    if (m !== 'text' && m !== 'replace') setEditingId(null);
                  }}
                  className={isActive ? activeToolBtn : toolBtn}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label(modeKeys[m])}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" data-testid="undo-btn" disabled={busy || !canUndo} onClick={onUndo} title={label('undo')} aria-label={label('undo')} className={toolBtn}>
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{label('undo')}</span>
            </button>
            <button type="button" data-testid="redo-btn" disabled={busy || !canRedo} onClick={onRedo} title={label('redo')} aria-label={label('redo')} className={toolBtn}>
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{label('redo')}</span>
            </button>

            <button
              type="button"
              data-testid="save-pdf-btn"
              disabled={!canSave}
              onClick={onSavePdf}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed transition"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{label('savePdf')}</span>
            </button>

            {result?.url && (
              <a
                href={result.url}
                download={result.filename}
                data-testid="toolbar-download-pdf"
                className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label('downloadPdf')}</span>
              </a>
            )}
          </div>
        </div>

        {/* Row 2: Typography controls + Field navigation + Zoom */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2">
          {toolId !== 'redact-pdf' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Font family */}
              <select
                aria-label={label('fontFamily')}
                disabled={busy}
                value={curFontFamily}
                onChange={(e) => applyStyle({ fontFamily: e.target.value })}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 text-xs font-medium"
              >
                <option value="sans">{label('fontSans')}</option>
                <option value="arabic">{label('fontArabic')}</option>
                <option value="serif">{label('fontSerif')}</option>
                <option value="mono">{label('fontMono')}</option>
              </select>

              {/* Font size stepper */}
              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden">
                <button type="button" disabled={busy} aria-label={`${label('fontSize')} -`} onClick={() => applyStyle({ fontSize: clamp(curFontSize - 2, 6, 96) })} className="h-9 px-2 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800">−</button>
                <input
                  type="number"
                  min="6"
                  max="120"
                  disabled={busy}
                  aria-label={label('fontSize')}
                  value={curFontSize}
                  onChange={(e) => applyStyle({ fontSize: clamp(Number(e.target.value) || 12, 6, 120) })}
                  className="h-9 w-12 bg-transparent text-center text-xs font-semibold focus:outline-none"
                />
                <button type="button" disabled={busy} aria-label={`${label('fontSize')} +`} onClick={() => applyStyle({ fontSize: clamp(curFontSize + 2, 6, 96) })} className="h-9 px-2 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800">+</button>
              </div>

              {/* Color picker */}
              <label className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 cursor-pointer" title={label('color')}>
                <input
                  type="color"
                  disabled={busy}
                  aria-label={label('color')}
                  value={curColor}
                  onChange={(e) => applyStyle({ color: e.target.value })}
                  className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
              </label>

              {/* Alignment */}
              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                {[['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]].map(([al, Icon]) => (
                  <button
                    key={al}
                    type="button"
                    disabled={busy}
                    aria-label={`${label('textAlign')}: ${al}`}
                    aria-pressed={curAlign === al}
                    onClick={() => applyStyle({ align: curAlign === al ? 'auto' : al })}
                    className={`h-9 px-2 hover:bg-slate-100 dark:hover:bg-slate-800 ${curAlign === al ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300' : ''}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ))}
              </div>

              {/* Direction RTL / LTR / Auto */}
              <button
                type="button"
                disabled={busy}
                aria-label={label('textDirection')}
                title={label('textDirection')}
                onClick={() => {
                  const next = curDir === 'auto' ? 'rtl' : curDir === 'rtl' ? 'ltr' : 'auto';
                  applyStyle({ dir: next });
                }}
                className={toolBtn}
              >
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{curDir.toUpperCase()}</span>
              </button>

              {/* Jump between fields/text boxes */}
              {focusTargets.length > 1 && (
                <div className="inline-flex items-center gap-1">
                  <button type="button" disabled={busy} onClick={() => jumpFocus(-1)} className={toolBtn} title={label('prevField')}>
                    <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                    <span className="hidden md:inline">{label('prevField')}</span>
                  </button>
                  <button type="button" disabled={busy} onClick={() => jumpFocus(1)} className={toolBtn} title={label('nextField')}>
                    <span className="hidden md:inline">{label('nextField')}</span>
                    <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : <div />}

          {/* Zoom controls */}
          <div className="flex items-center gap-1">
            <button type="button" disabled={zoom <= 0.6} onClick={() => setZoom((z) => clamp(Math.round((z - 0.25) * 100) / 100, 0.5, 2.5))} aria-label={label('zoomOut')} className={toolBtn}>
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="min-w-12 text-center text-xs font-bold tabular-nums">{number(Math.round(zoom * 100))}%</span>
            <button type="button" disabled={zoom >= 2.5} onClick={() => setZoom((z) => clamp(Math.round((z + 0.25) * 100) / 100, 0.5, 2.5))} aria-label={label('zoomIn')} className={toolBtn}>
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setZoom(1)} aria-label={label('zoomFit')} title={label('zoomFit')} className={toolBtn}>
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Honest document-type & mode indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 px-3 py-1.5 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>
              {mode === 'replace'
                ? (isScannedPage ? label('scannedReplaceNote') : label('replaceModeNote'))
                : isScannedPage
                  ? label('scannedPageBadge')
                  : hasWidgetsOnPage
                    ? label('interactiveFormBadge')
                    : label('directTypeHint')}
            </span>
          </span>
          {pages.length > 1 && (
            <div className="inline-flex items-center gap-1.5 shrink-0">
              <button type="button" disabled={busy || activePage <= 0} onClick={() => setActivePage(activePage - 1)} aria-label={label('prevPage')} className="rounded border border-slate-200 dark:border-slate-700 p-1 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40">
                <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
              <span className="font-semibold tabular-nums">{label('page')} {number(activePage + 1)} / {number(totalPages || pages.length)}</span>
              <button type="button" disabled={busy || activePage >= pages.length - 1} onClick={() => setActivePage(activePage + 1)} aria-label={label('nextPage')} className="rounded border border-slate-200 dark:border-slate-700 p-1 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40">
                <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* SCROLLABLE / ZOOMABLE PAGE CANVAS */}
      <div
        ref={viewportWrapRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="min-w-0 overflow-auto rounded-xl bg-slate-200/80 dark:bg-slate-950 p-2 sm:p-4"
        style={{ maxHeight: '78vh', WebkitOverflowScrolling: 'touch' }}
      >
        <div style={{ width: `${Math.round(zoom * 100)}%`, minWidth: zoom > 1 ? `${Math.round(zoom * 100)}%` : '100%' }} className="mx-auto">
          <div
            ref={surfaceRef}
            data-testid="direct-page-canvas"
            role="application"
            tabIndex={busy ? -1 : 0}
            aria-label={`${label('pageCanvas')} ${label('page')} ${number(activePage + 1)}`}
            onKeyDown={(event) => {
              if (event.target === event.currentTarget && ['Enter', ' '].includes(event.key) && mode === 'text') {
                event.preventDefault();
                createAndFocusDirectText(0.1, 0.12, overlayText.trim() || '');
              }
            }}
            onClick={handleSurfaceClick}
            onPointerDown={handleSurfacePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            className="relative mx-auto w-full max-w-[920px] overflow-hidden rounded-lg bg-white shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            style={{
              aspectRatio: `${page.width} / ${page.height}`,
              touchAction: ['rect', 'highlight', 'redact'].includes(mode) ? 'none' : 'manipulation',
              direction: 'ltr',
              cursor: mode === 'text' ? 'text' : mode === 'select' ? 'default' : 'crosshair',
            }}
          >
            {/* Crisp vector-rendered PDF page preview */}
            <img
              src={page.url}
              alt={`${label('page')} ${number(activePage + 1)}`}
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full select-none"
            />

            {/* LAYER 1: Original PDF extractable text targets (only visible in visual Replace mode) */}
            {mode === 'replace' && (structure?.textBlocks || []).map((tb) => (
              <button
                key={tb.id}
                type="button"
                data-testid="original-text-block"
                title={label('clickOriginalTextToReplace')}
                onClick={(event) => {
                  event.stopPropagation();
                  const padX = 0.005;
                  const padY = 0.003;
                  const x = clamp(tb.x - padX, 0, 0.95);
                  const y = clamp(tb.y - padY, 0, 0.95);
                  const w = clamp(Math.max(tb.w + padX * 2, 0.22), 0.08, 1 - x);
                  const h = clamp(Math.max(tb.h + padY * 2, 0.045), 0.035, 1 - y);
                  const isRtl = RTL_RE.test(tb.str);
                  const created = createAndFocusDirectText(x, y, tb.str, {
                    w,
                    h,
                    fontSize: clamp(Math.round(tb.fontSize || 12), 8, 48),
                    bgColor: '#ffffff',
                    dir: isRtl ? 'rtl' : 'ltr',
                    isVisualReplacement: true,
                  });
                  onSelectTextBlock?.(tb, created);
                }}
                className="absolute z-10 rounded border border-dashed border-amber-500/80 bg-amber-300/15 hover:bg-amber-300/35 focus-visible:ring-2 focus-visible:ring-amber-500 transition"
                style={{
                  left: `${tb.x * 100}%`,
                  top: `${tb.y * 100}%`,
                  width: `${tb.w * 100}%`,
                  height: `${tb.h * 100}%`,
                }}
              />
            ))}

            {/* LAYER 2: Interactive AcroForm widgets directly clickable & editable on the page */}
            {toolId !== 'redact-pdf' && (structure?.widgets || []).map((widget, wIdx) => {
              if (widget.readOnly || !['text', 'checkbox', 'dropdown', 'option-list', 'radio'].includes(widget.type)) return null;
              const val = fieldValueFor(widget);
              const widgetFontPx = clamp(Math.round(widget.h * (surfaceWidth ? (surfaceWidth * pdfHeight / pdfWidth) : pdfHeight) * 0.58), 11, 20);
              const baseStyle = {
                left: `${widget.x * 100}%`,
                top: `${widget.y * 100}%`,
                width: `${widget.w * 100}%`,
                height: `${widget.h * 100}%`,
              };

              if (widget.type === 'checkbox') {
                return (
                  <label
                    key={widget.id}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute z-20 flex items-center justify-center rounded border border-blue-400/70 bg-blue-50/35 hover:bg-blue-100/50 cursor-pointer"
                    style={baseStyle}
                    title={widget.name}
                  >
                    <input
                      ref={(el) => { if (el) widgetRefs.current.set(widget.id, el); else widgetRefs.current.delete(widget.id); }}
                      data-widget-id={widget.id}
                      data-testid={`form-widget-${widget.name}`}
                      aria-label={`${label('forms')} #${wIdx + 1} (${label('onPage')})`}
                      type="checkbox"
                      disabled={busy}
                      checked={Boolean(val)}
                      onChange={(e) => onFieldChange(widget.name, e.target.checked)}
                      className="h-4 w-4 accent-blue-600 cursor-pointer"
                    />
                  </label>
                );
              }

              if (widget.type === 'radio') {
                return (
                  <label
                    key={widget.id}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute z-20 flex items-center justify-center rounded-full border border-blue-400/70 bg-blue-50/35 cursor-pointer"
                    style={baseStyle}
                    title={`${widget.name}: ${widget.radioValue}`}
                  >
                    <input
                      ref={(el) => { if (el) widgetRefs.current.set(widget.id, el); else widgetRefs.current.delete(widget.id); }}
                      data-widget-id={widget.id}
                      aria-label={`${label('forms')} #${wIdx + 1} (${label('onPage')})`}
                      type="radio"
                      name={`pdf-radio-${widget.name}`}
                      disabled={busy}
                      checked={val === widget.radioValue}
                      onChange={() => onFieldChange(widget.name, widget.radioValue)}
                      className="h-4 w-4 accent-blue-600 cursor-pointer"
                    />
                  </label>
                );
              }

              if (widget.type === 'dropdown' || widget.type === 'option-list') {
                const metaOpts = formInfo?.find((f) => f.name === widget.name)?.options || widget.options || [];
                return (
                  <select
                    key={widget.id}
                    ref={(el) => { if (el) widgetRefs.current.set(widget.id, el); else widgetRefs.current.delete(widget.id); }}
                    data-widget-id={widget.id}
                    data-testid={`form-widget-${widget.name}`}
                    disabled={busy}
                    title={widget.name}
                    aria-label={`${label('forms')} #${wIdx + 1} (${label('onPage')})`}
                    value={Array.isArray(val) ? val[0] || '' : val || ''}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    onFocus={(e) => { activeInputRef.current = e.currentTarget; }}
                    onChange={(e) => onFieldChange(widget.name, e.target.value)}
                    className="absolute z-20 rounded border border-blue-400/80 bg-blue-50/40 px-1 text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    style={{ ...baseStyle, fontSize: `${widgetFontPx}px` }}
                  >
                    <option value="">{label('chooseOption')}</option>
                    {metaOpts.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                );
              }

              // Direct text AcroForm field right on the page
              const Tag = widget.multiLine ? 'textarea' : 'input';
              return (
                <Tag
                  key={widget.id}
                  ref={(el) => { if (el) widgetRefs.current.set(widget.id, el); else widgetRefs.current.delete(widget.id); }}
                  data-widget-id={widget.id}
                  data-testid={`form-widget-${widget.name}`}
                  type={widget.multiLine ? undefined : 'text'}
                  dir="auto"
                  disabled={busy}
                  maxLength={widget.maxLen}
                  title={widget.name}
                  aria-label={`${label('forms')} #${wIdx + 1} (${label('onPage')})`}
                  placeholder={widget.name}
                  value={val ?? ''}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onFocus={(e) => {
                    activeInputRef.current = e.currentTarget;
                    setSelectedId(null);
                    setEditingId(null);
                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                  }}
                  onChange={(e) => onFieldChange(widget.name, e.target.value)}
                  className="absolute z-20 rounded border border-blue-400/80 bg-blue-50/35 px-1.5 text-slate-900 placeholder:text-blue-700/50 focus:z-30 focus:border-blue-600 focus:bg-white/95 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  style={{
                    ...baseStyle,
                    fontFamily: FONT_STACKS[curFontFamily] || FONT_STACKS.sans,
                    fontSize: `${widgetFontPx}px`,
                    lineHeight: 1.2,
                  }}
                />
              );
            })}

            {/* LAYER 3: User annotations (Direct-typing text boxes, visual replacements, signatures, images, shapes, redactions) */}
            {activeAnnotations.map((a) => {
              const isSelected = selectedId === a.id;
              const isEditing = editingId === a.id && a.type === 'text';
              const fontStack = FONT_STACKS[a.fontFamily] || FONT_STACKS.sans;
              const resolvedDir = a.dir === 'rtl' ? 'rtl' : a.dir === 'ltr' ? 'ltr' : RTL_RE.test(a.text || '') ? 'rtl' : (lang === 'ar' ? 'rtl' : 'ltr');
              const resolvedAlign = a.align && a.align !== 'auto' ? a.align : (resolvedDir === 'rtl' ? 'right' : 'left');
              const renderedFontPx = Math.max(10, (a.fontSize || 16) * pxScale);

              return (
                <div
                  key={a.id}
                  data-testid={`annotation-${a.type}`}
                  role="group"
                  aria-label={`${label('overlay')}: ${label(modeKeys[a.type] || 'addText')}`}
                  onPointerDown={(event) => {
                    if (a.type === 'text' && isEditing) {
                      event.stopPropagation();
                      return;
                    }
                    if (a.type === 'text' && (mode === 'text' || mode === 'replace')) {
                      event.stopPropagation();
                      return;
                    }
                    handleOverlayPointerDown(event, a, 'move');
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (a.type === 'text' && !isEditing && (mode === 'text' || mode === 'replace')) {
                      flushSync(() => {
                        setSelectedId(a.id);
                        setEditingId(a.id);
                      });
                      focusAnnotationTextarea(a.id);
                    }
                  }}
                  onDoubleClick={(event) => {
                    if (a.type !== 'text' || busy) return;
                    event.stopPropagation();
                    flushSync(() => {
                      setSelectedId(a.id);
                      setEditingId(a.id);
                    });
                    focusAnnotationTextarea(a.id);
                  }}
                  className={`absolute ${isSelected || isEditing ? 'z-30 ring-2 ring-blue-500 rounded-sm' : 'z-20 hover:ring-1 hover:ring-blue-400 rounded-sm'} ${a.type === 'redact' ? 'bg-black' : ''}`}
                  style={{
                    left: `${a.x * 100}%`,
                    top: `${a.y * 100}%`,
                    width: `${a.w * 100}%`,
                    height: `${a.h * 100}%`,
                    color: a.color,
                    backgroundColor: a.bgColor || (a.type === 'highlight' ? a.color : undefined),
                    touchAction: isEditing ? 'auto' : 'none',
                    cursor: isEditing ? 'text' : 'move',
                    ...(a.type === 'rect' ? { border: `1.5px solid ${a.color}` } : {}),
                  }}
                >
                  {a.type === 'highlight' && <span className="pointer-events-none absolute inset-0 bg-white/70" />}

                  {/* Floating mini action bar above selected element (touch-friendly Move / Edit / Delete) */}
                  {(isSelected || isEditing) && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute -top-9 start-0 z-40 flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1 py-0.5 shadow-md"
                      style={{ direction: 'ltr' }}
                    >
                      <button
                        type="button"
                        aria-label={label('moveOverlay')}
                        title={label('moveOverlay')}
                        onPointerDown={(event) => handleOverlayPointerDown(event, a, 'move')}
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-grab active:cursor-grabbing"
                        style={{ touchAction: 'none' }}
                      >
                        <Move className="h-3.5 w-3.5" />
                      </button>
                      {a.type === 'text' && (
                        <button
                          type="button"
                          aria-label={isEditing ? label('doneEditing') : label('editTextInline')}
                          title={isEditing ? label('doneEditing') : label('editTextInline')}
                          onClick={(event) => {
                            event.stopPropagation();
                            if (isEditing) setEditingId(null);
                            else {
                              flushSync(() => setEditingId(a.id));
                              focusAnnotationTextarea(a.id);
                            }
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950"
                        >
                          {isEditing ? <Check className="h-3.5 w-3.5" /> : <Type className="h-3.5 w-3.5" />}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={label('deleteOverlay')}
                        title={label('deleteOverlay')}
                        onClick={(event) => {
                          event.stopPropagation();
                          deleteAnnotation(a.id, true);
                          if (editingId === a.id) setEditingId(null);
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Visual content */}
                  {a.dataUrl ? (
                    <img src={a.dataUrl} alt={label(modeKeys[a.type])} draggable={false} className="pointer-events-none h-full w-full object-contain object-left-top" />
                  ) : a.type === 'text' ? (
                    isEditing ? (
                      <textarea
                        ref={(el) => {
                          if (el) textareaRefs.current.set(a.id, el);
                          else textareaRefs.current.delete(a.id);
                        }}
                        data-testid="direct-text-input"
                        dir={resolvedDir}
                        value={a.text}
                        placeholder={label('typeHerePlaceholder')}
                        onPointerDown={(e) => e.stopPropagation()}
                        onFocus={(e) => {
                          activeInputRef.current = e.currentTarget;
                          e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
                        }}
                        onChange={(e) => {
                          updateAnnotation(a.id, { text: e.target.value }, false);
                          autoGrowTextarea(a, e.currentTarget);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingId(null);
                          }
                        }}
                        className="block h-full w-full resize-none overflow-hidden border-0 bg-blue-50/20 p-0 focus:outline-none"
                        style={{
                          fontFamily: fontStack,
                          fontSize: `${renderedFontPx}px`,
                          lineHeight: 1.25,
                          color: a.color,
                          textAlign: resolvedAlign,
                          backgroundColor: a.bgColor || 'rgba(239, 246, 255, 0.35)',
                        }}
                      />
                    ) : (
                      <div
                        dir={resolvedDir}
                        className="h-full w-full whitespace-pre-wrap break-words select-none"
                        style={{
                          fontFamily: fontStack,
                          fontSize: `${renderedFontPx}px`,
                          lineHeight: 1.25,
                          color: a.color,
                          textAlign: resolvedAlign,
                        }}
                      >
                        {a.text || <span className="opacity-45">{label('typeHerePlaceholder')}</span>}
                      </div>
                    )
                  ) : null}

                  {/* Touch-friendly resize handle */}
                  {(isSelected || isEditing) && (
                    <button
                      type="button"
                      aria-label={label('resizeOverlay')}
                      onPointerDown={(event) => handleOverlayPointerDown(event, a, 'resize')}
                      onClick={(event) => event.stopPropagation()}
                      className="absolute -bottom-2 -right-2 z-40 h-6 w-6 rounded-full border-2 border-white bg-blue-600 shadow-md"
                      style={{ touchAction: 'none', cursor: 'nwse-resize' }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* HORIZONTAL THUMBNAIL STRIP FOR MULTI-PAGE NAVIGATION */}
      {pages.length > 1 && (
        <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5">
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1" style={{ WebkitOverflowScrolling: 'touch' }}>
            {pages.map((p) => {
              const count = countByPage.get(p.page) || 0;
              const isCurrent = activePage === p.page;
              return (
                <button
                  key={p.page}
                  type="button"
                  disabled={busy}
                  data-testid={`thumb-page-${p.page + 1}`}
                  onClick={() => { setActivePage(p.page); setSelectedId(null); setEditingId(null); }}
                  className={`relative shrink-0 rounded-lg border p-1.5 transition ${isCurrent ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 ring-2 ring-blue-500/40' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400'}`}
                >
                  <img src={p.url} alt={`${label('page')} ${number(p.page + 1)}`} className="h-20 w-16 rounded object-contain bg-white" draggable={false} />
                  <span className="mt-1 block text-center text-[11px] font-semibold">{number(p.page + 1)}</span>
                  {count > 0 && (
                    <span className="absolute -top-1.5 -end-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white shadow">
                      {number(count)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
