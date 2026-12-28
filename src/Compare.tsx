import { useEffect, useState } from 'react';

type Pair = { before: string; after: string } | null;

export default function Compare() {
  const [pair, setPair] = useState<Pair>(null);
  const [split, setSplit] = useState(50);

  useEffect(() => window.visua?.onEvent((e) => {
    if (e.type !== 'run_completed') return;
    (window as unknown as { visuaCompare: () => Promise<Pair> }).visuaCompare().then(setPair);
  }), []);

  return (
    <section className="panel" style={{ gridArea: 'pipe' }}>
      <h2>Before / after</h2>
      {pair ? (
        <div className="compare">
          <img src={pair.before} alt="Original" />
          <img src={pair.after} alt="Processed" style={{ clipPath: `inset(0 0 0 ${split}%)` }} />
          <i style={{ left: `${split}%` }} />
          <input type="range" min={0} max={100} value={split} aria-label="Before and after split"
            onChange={(e) => setSplit(Number(e.target.value))} />
        </div>
      ) : <p className="empty">Call show(original, processed) in your script, then press Run.</p>}
    </section>
  );
}
