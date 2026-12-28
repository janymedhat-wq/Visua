import { useEffect, useState } from 'react';

type Result = { image: string; size: string; hist: number[]; note: string };
type Api = {
  open(): Promise<string | null>;
  run(op: string, value: number): Promise<Result>;
  export(): Promise<void>;
};
const api = () => (window as unknown as { visuaLab: Api }).visuaLab;
const OPS = ['Original', 'Grayscale', 'Blur', 'Threshold', 'Edges', 'Outlines', 'Scan QR'];
const SLIDERS: Record<string, string> = { Blur: 'Blur strength', Threshold: 'Threshold', Edges: 'Edge sensitivity (low = more)' };

export default function Lab({ hidden }: { hidden: boolean }) {
  const [file, setFile] = useState<{ name: string; id: number }>();
  const [op, setOp] = useState('Original');
  const [value, setValue] = useState(80);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState('');

  useEffect(() => {
    if (!file) return;
    let stale = false;
    const timer = setTimeout(() => {
      api().run(op, value).then(
        (r) => { if (!stale) { setResult(r); setError(''); } },
        (e) => { if (!stale) { setResult(undefined); setError(String(e.message ?? e)); } },
      );
    }, 200);
    return () => { stale = true; clearTimeout(timer); };
  }, [file, op, value]);

  const open = async () => {
    const name = await api().open();
    if (name) { setResult(undefined); setFile({ name, id: Date.now() }); }
  };
  const max = Math.max(1, ...(result?.hist ?? []));

  return (
    <div className="lab" hidden={hidden}>
      <div className="lab-bar">
        <button onClick={open}>Open image</button>
        {OPS.map((o) => <button key={o} aria-pressed={o === op} onClick={() => setOp(o)}>{o}</button>)}
        <button onClick={() => api().export()} disabled={!result}>Save result</button>
      </div>
      {SLIDERS[op] && (
        <label>{SLIDERS[op]}: {value}
          <input type="range" min={0} max={255} value={value} onChange={(e) => setValue(Number(e.target.value))} />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      {result ? (
        <>
          <img src={`data:image/png;base64,${result.image}`} alt={`${op} result`} />
          <p>{file?.name}, {result.size}{result.note && `. ${result.note}`}</p>
          <svg viewBox="0 0 256 80" preserveAspectRatio="none" role="img" aria-label="Brightness histogram">
            {result.hist.map((n, i) => <rect key={i} x={i} y={80 - (n / max) * 80} width={1} height={(n / max) * 80} />)}
          </svg>
          <p>Brightness histogram: dark on the left, light on the right.</p>
        </>
      ) : <p className="empty">Open an image to start.</p>}
    </div>
  );
}
