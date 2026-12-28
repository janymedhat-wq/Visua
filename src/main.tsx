import { createRoot } from 'react-dom/client';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import { loader } from '@monaco-editor/react';
import App from './App';
import './styles.css';

// Use the bundled Monaco (local-first), not the default CDN copy.
self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
loader.config({ monaco });

createRoot(document.getElementById('root')!).render(<App />);
