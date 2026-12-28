// Open/save dialogs. The renderer never chooses a file path itself.
const { app, dialog, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');

const folder = path.join(__dirname, '..', 'my-scripts');
const filters = [{ name: 'Python', extensions: ['py'] }];
const state = new Map(); // webContents id -> { file, dirty }
const of = (contents) => {
  if (!state.has(contents.id)) state.set(contents.id, { file: null, dirty: false });
  return state.get(contents.id);
};
const discard = (win, button) => dialog.showMessageBoxSync(win, {
  type: 'warning', message: 'You have unsaved changes.',
  buttons: ['Cancel', button], defaultId: 0, cancelId: 0,
}) === 1;

module.exports = (ipcMain) => {
  app.on('browser-window-created', (_, win) => {
    const contents = win.webContents;
    const id = contents.id;
    contents.on('did-start-loading', () => state.delete(id));
    win.on('close', (event) => {
      if (state.get(id)?.dirty && !discard(win, 'Close without saving')) event.preventDefault();
    });
  });

  ipcMain.on('file:dirty', (event, dirty) => { of(event.sender).dirty = Boolean(dirty); });

  ipcMain.handle('file:open', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const current = of(event.sender);
    if (current.dirty && !discard(win, 'Discard and open')) return null;
    fsSync.mkdirSync(folder, { recursive: true });
    const picked = await dialog.showOpenDialog(win, { defaultPath: folder, properties: ['openFile'], filters });
    if (picked.canceled) return null;
    const file = picked.filePaths[0];
    if ((await fs.stat(file)).size > 1_000_000) throw new Error('File is larger than 1 MB');
    const text = await fs.readFile(file, 'utf8');
    current.file = file;
    return { name: path.basename(file), text };
  });

  ipcMain.handle('file:save', async (event, text, saveAs) => {
    if (typeof text !== 'string' || text.length > 1_000_000) throw new Error('Script is too large');
    const current = of(event.sender);
    let file = saveAs ? null : current.file;
    if (!file) {
      fsSync.mkdirSync(folder, { recursive: true });
      const picked = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), {
        defaultPath: current.file ?? path.join(folder, 'detection.py'), filters,
      });
      if (picked.canceled) return null;
      file = picked.filePath;
    }
    await fs.writeFile(file, text, 'utf8');
    current.file = file;
    return { name: path.basename(file) };
  });
};
