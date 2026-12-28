import Lab from './Lab';
import FileBar from './FileBar';
import Splitters from './Splitters';
import Compare from './Compare';
import Preview from './Preview';
import { EDITOR_OPTIONS } from './completion';
import { useEffect, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import { Play, Square, Folder, Image, Video, Camera, Database, Box, Minus, X, ArrowRight } from 'lucide-react';

type Env = { version: string; opencv: boolean } | null;
type Event = { type: string; stream?: string; message?: string; line?: number; status?: string; elapsed_ms?: number };
declare global {
  interface Window { visua?: {
    window(a: 'minimize' | 'maximize' | 'close'): void;
    detect(): Promise<Env>; run(code: string): Promise<boolean>; stop(): void;
    onEvent(cb: (e: Event) => void): () => void;
  } }
}

const SAMPLE = `import os
import cv2
import numpy as np

image = np.zeros((240, 320), np.uint8)
cv2.rectangle(image, (60, 60), (260, 180), 255, -1)
edges = cv2.Canny(image, 80, 160)

os.makedirs("outputs", exist_ok=True)
cv2.imwrite("outputs/edges.png", edges)
print("Edge pixels:", int((edges > 0).sum()))
`;

const RAIL = [['Projects', Folder], ['Image Lab', Image], ['Video Lab', Video], ['Camera', Camera], ['Datasets', Database], ['Models', Box]] as const;

export default function App() {
  const [env, setEnv] = useState<Env | undefined>(undefined);
  const [running, setRunning] = useState(false);
  const [view, setView] = useState(0);
  const [logs, setLogs] = useState<{ stream: string; text: string }[]>([]);
  const [elapsed, setElapsed] = useState<number>();
  const editor = useRef<Parameters<OnMount>[0]>();
  const [ed, setEd] = useState<Parameters<OnMount>[0]>();
  const log = (text: string, stream = 'info') => setLogs((all) => [...all, { stream, text }].slice(-500));

  useEffect(() => {
    window.visua?.detect().then(setEnv);
    return window.visua?.onEvent((e) => {
      if (e.type === 'log') log(e.message ?? '', e.stream);
      if (e.type === 'error_line' && e.line) {
        editor.current?.revealLineInCenter(e.line);
        editor.current?.setPosition({ lineNumber: e.line, column: 1 });
      }
      if (e.type === 'run_completed') {
        setRunning(false);
        setElapsed(e.elapsed_ms);
        log(`Run finished: ${e.status}\n`);
      }
    });
  }, []);

  const run = async () => {
    setLogs([]);
    setElapsed(undefined);
    setRunning(true);
    if (!(await window.visua?.run(editor.current?.getValue() ?? ''))) {
      setRunning(false);
      log('Could not start the run.\n', 'stderr');
    }
  };
  const win = (a: 'minimize' | 'maximize' | 'close') => () => window.visua?.window(a);
  const status = env === undefined ? 'Looking for Python…'
    : !env ? 'Python not found. Install it or set VISUA_PYTHON.'
    : `Python ${env.version}${env.opencv ? '' : ' (OpenCV missing)'}`;

  return (
    <div className="app">
      <header>
        <strong className="logo">▼ Visua</strong>
        <nav><button className="active">Editor</button></nav>
        <div className="win">
          <button aria-label="Minimize" onClick={win('minimize')}><Minus size={15} /></button>
          <button aria-label="Maximize" onClick={win('maximize')}><Square size={12} /></button>
          <button aria-label="Close" onClick={win('close')}><X size={15} /></button>
        </div>
      </header>
      <aside>
        {RAIL.map(([label, Icon], i) => (
          <button key={label} className={i === view ? 'active' : ''} disabled={i > 1} title={i > 1 ? 'Planned' : undefined} onClick={() => setView(i)}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </aside>
      <main style={{ display: view === 0 ? undefined : 'none' }}>
        <section className="panel" style={{ gridArea: 'code' }}>
          <FileBar editor={ed} />
          <div className="toolbar">
            <button onClick={run} disabled={!env || running}><Play size={13} /> Run</button>
            <button onClick={() => window.visua?.stop()} disabled={!running}><Square size={11} /> Stop</button>
            <span>{running ? 'Running…' : status}</span>
          </div>
          <div className="editor">
            <Editor language="python" theme="vs-dark" defaultValue={SAMPLE} onMount={(e) => { editor.current = e; setEd(e); }}
              options={EDITOR_OPTIONS} />
          </div>
        </section>
        <section className="panel" style={{ gridArea: 'preview' }}>
          <Preview />
        </section>
        <Compare />
        <section className="panel" style={{ gridArea: 'compare' }}>
          <h2>Console</h2>
          <pre className="console">
            {logs.length ? logs.map((l, i) => <span key={i} className={l.stream}>{l.text}</span>)
              : 'Scripts run with your user permissions. Only run code you trust.'}
          </pre>
          {running && (
            <input className="stdin" aria-label="Program input" placeholder="Type input and press Enter"
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                const text = e.currentTarget.value;
                (window as unknown as { visuaInput: (t: string) => void }).visuaInput(text);
                log(text + '\n');
                e.currentTarget.value = '';
              }} />
          )}
        </section>
        <section className="panel" style={{ gridArea: 'metrics' }}>
          <h2>Metrics</h2>
          <dl><div><dd>{elapsed === undefined ? '—' : `${elapsed.toFixed(0)} ms`}</dd><dt>Elapsed time</dt></div></dl>
        </section>
        <Splitters />
      </main>
      <Lab hidden={view !== 1} />
    </div>
  );
}
