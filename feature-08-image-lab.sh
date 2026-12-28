#!/usr/bin/env bash
# Feature 08: Image Lab (filters, QR and contour scan, histogram, export)
set -euo pipefail
[ -f electron/worker.cjs ] || { echo "Run this from the visua folder, after feature 01."; exit 1; }
if [ -f src/Lab.tsx ]; then echo "Feature 08 is already added."; exit 0; fi

backup=".visua/backup/feature-08-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup"
cp electron/main.cjs electron/preload.cjs src/App.tsx src/styles.css "$backup/"

node - <<'EOF'
const fs = require('node:fs');
let app = fs.readFileSync('src/App.tsx', 'utf8');
const swap = (from, to) => {
  if (!app.includes(from)) { console.error(`App.tsx: "${from}" not found. Nothing changed.`); process.exit(1); }
  app = app.replace(from, () => to);
};
swap('const [running, setRunning] = useState(false);',
  'const [running, setRunning] = useState(false);\n  const [view, setView] = useState(0);');
swap("className={i === 0 ? 'active' : ''} disabled={i !== 0} title={i ? 'Planned' : undefined}",
  "className={i === view ? 'active' : ''} disabled={i > 1} title={i > 1 ? 'Planned' : undefined} onClick={() => setView(i)}");
swap('<main>', "<main style={{ display: view === 0 ? undefined : 'none' }}>");
swap('</main>', '</main>\n      <Lab hidden={view !== 1} />');
fs.writeFileSync('src/App.tsx', "import Lab from './Lab';\n" + app);
EOF

cat > python/worker/lab.py <<'EOF'
import base64, json, sys
import cv2
import numpy as np

req = json.load(sys.stdin)
img = cv2.imdecode(np.fromfile(req["path"], np.uint8), cv2.IMREAD_COLOR)
if img is None:
    sys.exit("This image could not be read.")
scale = min(1, 1600 / max(img.shape[:2]))
if scale < 1:
    img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)

op, value, note = req["op"], int(req["value"]), ""
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
out = img
if op == "Grayscale":
    out = gray
elif op == "Blur":
    k = value // 8 * 2 + 1
    out = cv2.GaussianBlur(img, (k, k), 0)
elif op == "Threshold":
    out = cv2.threshold(gray, value, 255, cv2.THRESH_BINARY)[1]
elif op == "Edges":
    out = cv2.Canny(gray, value, min(255, value * 2))
elif op == "Outlines":
    edges = cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 0), 80, 160)
    found = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]
    out = cv2.drawContours(img.copy(), found, -1, (192, 214, 53), 2)
    note = f"{len(found)} outlines found"
elif op == "Scan QR":
    text, points, _ = cv2.QRCodeDetector().detectAndDecode(img)
    out = img.copy()
    if points is not None and text:
        cv2.polylines(out, [points.astype(int)], True, (192, 214, 53), 3)
    note = f"QR code: {text}" if text else "No readable QR code found"

levels = out if out.ndim == 2 else cv2.cvtColor(out, cv2.COLOR_BGR2GRAY)
hist = cv2.calcHist([levels], [0], None, [256], [0, 256]).ravel()
print(json.dumps({
    "image": base64.b64encode(cv2.imencode(".png", out)[1]).decode(),
    "size": f"{out.shape[1]} x {out.shape[0]}" + (" (scaled down)" if scale < 1 else ""),
    "hist": hist.astype(int).tolist(), "note": note,
}))
EOF

cat > electron/lab.cjs <<'EOF'
const { dialog, BrowserWindow } = require('electron');
const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

let source = null;
let result = null;
let python = null;
const script = path.join(__dirname, '..', 'python', 'worker', 'lab.py');
const exec = (cmd, args, input) => new Promise((resolve, reject) => {
  const child = execFile(cmd, args, { timeout: 30_000, maxBuffer: 50_000_000 },
    (error, stdout, stderr) => (error ? reject(new Error(stderr.trim() || error.message)) : resolve(stdout)));
  child.stdin.on('error', () => {});
  child.stdin.end(input);
});

async function findPython() {
  const custom = process.env.VISUA_PYTHON;
  for (const [cmd, ...args] of custom ? [[custom]] : [['python'], ['py', '-3'], ['python3']]) {
    try { await exec(cmd, [...args, '-c', 'import cv2']); return [cmd, ...args]; } catch { /* try the next one */ }
  }
  throw new Error('No Python with OpenCV found.');
}

module.exports = (ipcMain) => {
  const win = (event) => BrowserWindow.fromWebContents(event.sender);
  ipcMain.handle('lab:open', async (event) => {
    const picked = await dialog.showOpenDialog(win(event), {
      properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'bmp', 'webp'] }],
    });
    if (picked.canceled) return null;
    source = picked.filePaths[0];
    result = null;
    return path.basename(source);
  });
  ipcMain.handle('lab:run', async (_, op, value) => {
    if (!source) throw new Error('Open an image first.');
    python ??= await findPython();
    const [cmd, ...args] = python;
    const data = JSON.parse(await exec(cmd, [...args, script], JSON.stringify({ path: source, op, value })));
    result = data.image;
    return data;
  });
  ipcMain.handle('lab:export', async (event) => {
    if (!result) return;
    const picked = await dialog.showSaveDialog(win(event), {
      defaultPath: 'result.png', filters: [{ name: 'PNG', extensions: ['png'] }],
    });
    if (!picked.canceled) await fs.writeFile(picked.filePath, Buffer.from(result, 'base64'));
  });
};
EOF

cat > src/Lab.tsx <<'EOF'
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
EOF

cat >> electron/main.cjs <<'EOF'
require('./lab.cjs')(ipcMain);
EOF
cat >> electron/preload.cjs <<'EOF'
contextBridge.exposeInMainWorld('visuaLab', {
  open: () => ipcRenderer.invoke('lab:open'),
  run: (op, value) => ipcRenderer.invoke('lab:run', op, value),
  export: () => ipcRenderer.invoke('lab:export'),
});
EOF
cat >> src/styles.css <<'EOF'
.lab { display: flex; flex-direction: column; gap: 8px; min-width: 0; min-height: 0; padding: 12px; }
.lab[hidden] { display: none; }
.lab-bar { display: flex; flex-wrap: wrap; gap: 6px; }
.lab-bar button { border: 1px solid var(--line); }
.lab-bar button[aria-pressed="true"] { color: var(--accent); border-color: var(--accent); }
.lab label { display: flex; align-items: center; gap: 12px; }
.lab input { flex: 1; accent-color: var(--accent); }
.lab img { flex: 1; min-height: 0; width: 100%; object-fit: contain; }
.lab svg { flex: none; width: 100%; height: 90px; fill: var(--accent); background: var(--s1); }
.lab p { color: var(--muted); }
EOF

echo "Feature 08 added. Backup: $backup"
