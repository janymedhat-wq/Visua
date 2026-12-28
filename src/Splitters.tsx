import { useEffect, useRef, useState } from 'react';

// col: editor width, top: preview height, bottom: console row height (fractions of the workspace)
const DEFAULTS = { col: 0.42, top: 0.36, bottom: 0.28 };
type Key = keyof typeof DEFAULTS;
const LIMITS: Record<Key, [number, number]> = { col: [0.25, 0.7], top: [0.18, 0.5], bottom: [0.15, 0.45] };
const clamp = (k: Key, v: number) => Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));

function saved() {
  try {
    const s = JSON.parse(localStorage.getItem('visua-layout') ?? '{}');
    const read = (k: Key) => (Number.isFinite(s[k]) ? clamp(k, s[k]) : DEFAULTS[k]);
    return { col: read('col'), top: read('top'), bottom: read('bottom') };
  } catch {
    return DEFAULTS;
  }
}

export default function Splitters() {
  const [size, setSize] = useState(saved);
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const main = anchor.current?.parentElement;
    for (const [k, v] of Object.entries(size)) main?.style.setProperty(`--${k}`, String(v));
    try { localStorage.setItem('visua-layout', JSON.stringify(size)); } catch { /* not saved */ }
  }, [size]);

  const set = (k: Key, v: number) => setSize((s) => ({ ...s, [k]: clamp(k, v) }));

  const handle = (k: Key, label: string) => (
    <div
      className={`split split-${k}`}
      role="separator" tabIndex={0} aria-label={label}
      aria-orientation={k === 'col' ? 'vertical' : 'horizontal'}
      aria-valuenow={Math.round(size[k] * 100)}
      onDoubleClick={() => setSize(DEFAULTS)}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const box = anchor.current!.parentElement!.getBoundingClientRect();
        const x = (e.clientX - box.left - 8) / (box.width - 16);
        const y = (e.clientY - box.top - 8) / (box.height - 16);
        set(k, k === 'col' ? x : k === 'top' ? y : 1 - y);
      }}
      onKeyDown={(e) => {
        const keys = k === 'col' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
        if (!keys.includes(e.key)) return;
        e.preventDefault();
        const step = (e.key === keys[1] ? 0.02 : -0.02) * (k === 'bottom' ? -1 : 1);
        set(k, size[k] + step);
      }}
    />
  );

  return (
    <>
      <span ref={anchor} hidden />
      {handle('col', 'Resize editor width')}
      {handle('top', 'Resize preview height')}
      {handle('bottom', 'Resize console height')}
    </>
  );
}
