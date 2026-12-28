const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('visua', {
  window: (action) => ipcRenderer.send('window', action),
  detect: () => ipcRenderer.invoke('python:detect'),
  run: (code) => ipcRenderer.invoke('python:run', code),
  stop: () => ipcRenderer.send('python:stop'),
  onEvent: (callback) => {
    const listener = (_, message) => callback(message);
    ipcRenderer.on('python:event', listener);
    return () => ipcRenderer.removeListener('python:event', listener);
  },
});
contextBridge.exposeInMainWorld('visuaSymbols', () => ipcRenderer.invoke('python:symbols'));
contextBridge.exposeInMainWorld('visuaInput', (text) => ipcRenderer.send('python:input', text));
contextBridge.exposeInMainWorld('visuaImport', () => ipcRenderer.invoke('image:import'));
contextBridge.exposeInMainWorld('visuaCompare', () => ipcRenderer.invoke('image:compare'));
contextBridge.exposeInMainWorld('visuaFiles', {
  open: () => ipcRenderer.invoke('file:open'),
  save: (text, saveAs) => ipcRenderer.invoke('file:save', text, saveAs),
  dirty: (value) => ipcRenderer.send('file:dirty', value),
});
contextBridge.exposeInMainWorld('visuaLab', {
  open: () => ipcRenderer.invoke('lab:open'),
  run: (op, value) => ipcRenderer.invoke('lab:run', op, value),
  export: () => ipcRenderer.invoke('lab:export'),
});
contextBridge.exposeInMainWorld('visuaTabs', {
  list: () => ipcRenderer.invoke('tabs:list'),
  pick: () => ipcRenderer.invoke('tabs:pick'),
  read: (file) => ipcRenderer.invoke('tabs:read', file),
  save: (file, name, text) => ipcRenderer.invoke('tabs:save', file, name, text),
  confirm: (name) => ipcRenderer.invoke('tabs:confirm', name),
  dirty: (value) => ipcRenderer.send('tabs:dirty', value),
});
