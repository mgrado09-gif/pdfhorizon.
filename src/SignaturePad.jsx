import React, { useEffect, useRef, useState } from 'react';

const inputClass = 'w-full min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';
const buttonClass = 'rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50';

/** A local-only visual signature. It does not create a digital certificate. */
export default function SignaturePad({ label, onChange, onError, disabled = false }) {
  const [mode, setMode] = useState('typed');
  const [name, setName] = useState('');
  const [ready, setReady] = useState(false);
  const canvasRef = useRef(null);
  const drawing = useRef(null);
  const uploadedRef = useRef(null);
  const changeRef = useRef(onChange);
  const readGeneration = useRef(0);
  changeRef.current = onChange;

  useEffect(() => () => { readGeneration.current += 1; }, []);

  useEffect(() => {
    let disposed = false;
    if (mode !== 'typed') return undefined;
    const render = async () => {
      if (!name.trim()) { setReady(false); changeRef.current(null); return; }
      await document.fonts?.ready;
      if (disposed) return;
      const canvas = document.createElement('canvas');
      canvas.width = 1200; canvas.height = 300;
      const context = canvas.getContext('2d');
      if (!context) { onError('errorNotImplemented'); return; }
      const rtl = /[\u0590-\u08ff\ufb1d-\ufeff]/.test(name);
      let size = 110;
      context.font = `${size}px Cairo, Inter, "Noto Sans Devanagari", "Noto Sans SC", cursive`;
      while (context.measureText(name).width > 1140 && size > 12) {
        size -= 2; context.font = `${size}px Cairo, Inter, "Noto Sans Devanagari", "Noto Sans SC", cursive`;
      }
      context.fillStyle = '#111827'; context.textBaseline = 'middle';
      context.direction = rtl ? 'rtl' : 'ltr'; context.textAlign = rtl ? 'right' : 'left';
      context.fillText(name, rtl ? 1170 : 30, 150);
      changeRef.current(canvas.toDataURL('image/png')); setReady(true);
      canvas.width = 0; canvas.height = 0;
    };
    render().catch(() => { if (!disposed) onError('errorGeneric'); });
    return () => { disposed = true; };
  }, [name, mode, onError]);

  const switchMode = (next) => {
    readGeneration.current += 1;
    setMode(next); setReady(false); drawing.current = null; onChange(null);
  };
  const point = (event) => {
    const canvas = canvasRef.current; const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  };
  const start = (event) => {
    if (disabled || event.button > 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const p = point(event); drawing.current = { pointerId: event.pointerId, ...p };
    const context = canvasRef.current.getContext('2d');
    context.fillStyle = '#111827'; context.beginPath(); context.arc(p.x, p.y, 2.5, 0, Math.PI * 2); context.fill();
  };
  const move = (event) => {
    if (disabled || !drawing.current || drawing.current.pointerId !== event.pointerId) return;
    event.preventDefault();
    const p = point(event); const context = canvasRef.current.getContext('2d');
    context.strokeStyle = '#111827'; context.lineWidth = 5; context.lineCap = 'round'; context.lineJoin = 'round';
    context.beginPath(); context.moveTo(drawing.current.x, drawing.current.y); context.lineTo(p.x, p.y); context.stroke();
    drawing.current = { pointerId: event.pointerId, ...p };
  };
  const finish = (event) => {
    if (!drawing.current || drawing.current.pointerId !== event.pointerId) return;
    drawing.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    onChange(canvasRef.current.toDataURL('image/png')); setReady(true);
  };
  const clear = () => {
    readGeneration.current += 1; drawing.current = null;
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    if (uploadedRef.current) uploadedRef.current.value = '';
    setName(''); setReady(false); onChange(null);
  };
  const upload = (event) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!/^(image\/(png|jpeg|webp))$/.test(file.type) && !/\.(png|jpe?g|webp)$/i.test(file.name)) { onError('errorFileType'); return; }
    if (file.size > 100 * 1024 * 1024) { onError('errorFileTooLarge'); return; }
    const generation = ++readGeneration.current;
    const reader = new FileReader();
    reader.onerror = () => { if (generation === readGeneration.current) onError('errorInvalidPdf'); };
    reader.onload = () => {
      if (generation !== readGeneration.current) return;
      if (typeof reader.result !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/.test(reader.result)) { onError('errorFileType'); return; }
      onChange(reader.result); setReady(true);
    };
    reader.readAsDataURL(file);
  };

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
      <legend className="px-1 text-sm font-semibold">{label('signatureSource')}</legend>
      <div className="flex flex-wrap gap-2">
        {['typed', 'drawn', 'uploaded'].map((value) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => switchMode(value)}
            className={`${buttonClass} ${mode === value ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300' : ''}`}>
            {label({ typed: 'signatureTyped', drawn: 'signatureDrawn', uploaded: 'signatureUploaded' }[value])}
          </button>
        ))}
      </div>
      {mode === 'typed' && <label className="block space-y-1 text-sm"><span>{label('signatureName')}</span><input maxLength={160} value={name} onChange={(event) => setName(event.target.value)} className={inputClass} /></label>}
      {mode === 'drawn' && <canvas ref={canvasRef} width={900} height={300} aria-label={label('signaturePad')}
        onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}
        className="block w-full max-w-full rounded-lg border border-slate-300 bg-white" style={{ aspectRatio: '3 / 1', touchAction: 'none' }} />}
      {mode === 'uploaded' && <label className="block space-y-1 text-sm"><span>{label('uploadSignature')}</span><input ref={uploadedRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} className={`${inputClass} file:me-2 file:border-0 file:bg-blue-50 file:text-blue-700`} /></label>}
      <button type="button" onClick={clear} className={buttonClass}>{label('clearSignature')}</button>
      {ready && <p className="text-xs text-blue-700 dark:text-blue-300" role="status">{label('signatureReady')}</p>}
    </fieldset>
  );
}
