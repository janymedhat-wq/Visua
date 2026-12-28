import { useEffect, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as monaco from 'monaco-editor';

type File = { path: string; name: string };
type Tab = { path: string | null; name: string; model: monaco.editor.ITextModel; saved: number };
type Api = {
  list(): Promise<File[]>; pick(): Promise<File | null>; read(path: string): Promise<string>;
  save(path: string | null, name: string, text: string): Promise<File | null>;
  confirm(name: string): Promise<boolean>; dirty(value: boolean): void;
};
const api = () => (window as unknown as { visuaTabs: Api }).visuaTabs;
const isDirty = (t: Tab) => t.model.getAlternativeVersionId() !== t.saved;

export default function Tabs({ editor }: { editor?: monaco.editor.IStandaloneCodeEditor }) {
  const tabs = useRef<Tab[]>([]);
  const active = useRef<Tab>();
  const untitled = useRef(0);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [, render] = useReducer((n: number) => n + 1, 0);

  const refresh = () => { render(); api().dirty(tabs.current.some(isDirty)); };
  const guard = async (task: () => Promise<void>) => {
    if (!editor) return;
    setError('');
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };
  const show = (tab: Tab) => { active.current = tab; editor!.setModel(tab.model); editor!.focus(); refresh(); };
  const add = (path: string | null, name: string, model: monaco.editor.ITextModel) => {
    const tab = { path, name, model, saved: model.getAlternativeVersionId() };
    model.onDidChangeContent(refresh);
    tabs.current.push(tab);
    show(tab);
  };
  const create = () => add(null, `untitled-${++untitled.current}.py`, monaco.editor.createModel('', 'python'));

  const open = (file: File) => guard(async () => {
    const find = () => tabs.current.find((t) => t.path === file.path);
    if (!find()) {
      const text = await api().read(file.path);
      if (!find()) return add(file.path, file.name, monaco.editor.createModel(text, 'python'));
    }
    show(find()!);
  });
  const pick = () => guard(async () => { const file = await api().pick(); if (file) await open(file); });

  const save = (saveAs: boolean) => guard(async () => {
    const tab = active.current!;
    const version = tab.model.getAlternativeVersionId();
    const file = await api().save(saveAs ? null : tab.path, tab.name, tab.model.getValue());
    if (!file) return;
    for (const other of [...tabs.current]) {
      if (other === tab || other.path !== file.path) continue;
      if (isDirty(other)) other.path = null;
      else { tabs.current.splice(tabs.current.indexOf(other), 1); other.model.dispose(); }
    }
    Object.assign(tab, { path: file.path, name: file.name, saved: version });
    refresh();
    setFiles(await api().list());
  });

  const close = (tab: Tab) => guard(async () => {
    if (isDirty(tab) && !(await api().confirm(tab.name))) return;
    const i = tabs.current.indexOf(tab);
    if (i < 0) return;
    tabs.current.splice(i, 1);
    if (active.current === tab) {
      const next = tabs.current[Math.max(0, i - 1)];
      if (next) show(next); else create();
    }
    tab.model.dispose();
    refresh();
  });

  useEffect(() => {
    if (!editor) return;
    add(null, 'detection.py', editor.getModel()!);
    void guard(async () => setFiles(await api().list()));
    const keys = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (!['s', 'o', 'n'].includes(key)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (key === 's') void save(e.shiftKey);
      else if (key === 'o') void pick();
      else create();
    };
    window.addEventListener('keydown', keys, true);
    return () => window.removeEventListener('keydown', keys, true);
  }, [editor]);

  const sidebar = document.querySelector('aside');

  return (
    <>
      <div className="tabs">
        {tabs.current.map((t, i) => (
          <span key={i} className={t === active.current ? 'tab current' : 'tab'}>
            <button onClick={() => show(t)}>{t.name}{isDirty(t) && ' ●'}</button>
            <button aria-label={`Close ${t.name}`} onClick={() => close(t)}>×</button>
          </span>
        ))}
        <button aria-label="New script" title="Ctrl+N" onClick={create}>+</button>
      </div>
      <div className="filebar">
        {error && <span role="alert">{error}</span>}
        <button onClick={pick} title="Ctrl+O">Open</button>
        <button onClick={() => save(false)} title="Ctrl+S">Save</button>
        <button onClick={() => save(true)} title="Ctrl+Shift+S">Save as</button>
      </div>
      {sidebar && createPortal(
        <div className="explorer">
          <div><strong>My scripts</strong>
            <button onClick={() => guard(async () => setFiles(await api().list()))}>Refresh</button></div>
          {files.map((f) => (
            <button key={f.path} className={f.path === active.current?.path ? 'active' : ''} onClick={() => open(f)}>
              {f.name}
            </button>
          ))}
          {!files.length && <p>Save a script to see it here.</p>}
        </div>, sidebar)}
    </>
  );
}
