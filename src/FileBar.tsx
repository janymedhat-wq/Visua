import { useEffect, useRef, useState } from 'react';
import type { OnMount } from '@monaco-editor/react';

type Api = {
  open(): Promise<{ name: string; text: string } | null>;
  save(text: string, saveAs: boolean): Promise<{ name: string } | null>;
  dirty(value: boolean): void;
};
const api = () => (window as unknown as { visuaFiles: Api }).visuaFiles;

export default function FileBar({ editor }: { editor?: Parameters<OnMount>[0] }) {
  const [name, setName] = useState('detection.py');
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const saved = useRef(0);

  const mark = (value: boolean) => { setDirty(value); api().dirty(value); };
  const version = () => editor!.getModel()!.getAlternativeVersionId();

  const guard = async (task: () => Promise<void>) => {
    if (!editor) return;
    setError('');
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };
  const open = () => guard(async () => {
    const file = await api().open();
    if (!file) return;
    editor!.setValue(file.text);
    saved.current = version();
    setName(file.name);
    mark(false);
  });
  const save = (saveAs: boolean) => guard(async () => {
    const at = version();
    const file = await api().save(editor!.getValue(), saveAs);
    if (!file) return;
    saved.current = at;
    setName(file.name);
    mark(version() !== at);
  });

  useEffect(() => {
    if (!editor) return;
    saved.current = version();
    const sub = editor.onDidChangeModelContent(() => mark(version() !== saved.current));
    const keys = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key !== 's' && key !== 'o') return;
      e.preventDefault();
      if (!e.repeat) void (key === 'o' ? open() : save(e.shiftKey));
    };
    window.addEventListener('keydown', keys, true);
    return () => { sub.dispose(); window.removeEventListener('keydown', keys, true); };
  }, [editor]);

  return (
    <div className="filebar">
      <h2>{name}{dirty && ' ●'}</h2>
      {error && <span role="alert">{error}</span>}
      <button onClick={open} title="Ctrl+O">Open</button>
      <button onClick={() => save(false)} title="Ctrl+S">Save</button>
      <button onClick={() => save(true)} title="Ctrl+Shift+S">Save as</button>
    </div>
  );
}
