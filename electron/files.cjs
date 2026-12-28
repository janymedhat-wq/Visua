// The renderer may only touch files listed from my-scripts/ or picked in a dialog.
const { app, dialog, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const folder = path.join(require('./root.cjs'), 'my-scripts');
const filters = [{ name: 'Python', extensions: ['py'] }];
const allowed = new Set();
const dirty = new Map();
const info = (file) => { allowed.add(file); return { path: file, name: path.basename(file) }; };
const check = (file) => { if (!allowed.has(file)) throw new Error('File is not part of this session'); };
const ask = (win, message, button) => dialog.showMessageBoxSync(win, {
  type: 'warning', message, buttons: ['Cancel', button], defaultId: 0, cancelId: 0,
}) === 1;

module.exports = (ipcMain) => {
  app.on('browser-window-created', (_, win) => {
    const id = win.webContents.id;
    win.webContents.on('did-start-loading', () => dirty.delete(id));
    win.on('close', (event) => {
      if (dirty.get(id) && !ask(win, 'You have unsaved changes.', 'Close without saving')) event.preventDefault();
    });
  });
  const win = (event) => BrowserWindow.fromWebContents(event.sender);

  ipcMain.on('tabs:dirty', (event, value) => dirty.set(event.sender.id, Boolean(value)));
  ipcMain.handle('tabs:confirm', (event, name) => ask(win(event), `Discard unsaved changes to ${name}?`, 'Discard'));
  ipcMain.handle('tabs:list', async () => {
    await fs.mkdir(folder, { recursive: true });
    const entries = await fs.readdir(folder, { withFileTypes: true });
    return entries.filter((e) => e.isFile() && e.name.endsWith('.py')).map((e) => info(path.join(folder, e.name)));
  });
  ipcMain.handle('tabs:pick', async (event) => {
    const picked = await dialog.showOpenDialog(win(event), { defaultPath: folder, properties: ['openFile'], filters });
    return picked.canceled ? null : info(picked.filePaths[0]);
  });
  ipcMain.handle('tabs:read', async (_, file) => {
    check(file);
    if ((await fs.stat(file)).size > 1_000_000) throw new Error('File is larger than 1 MB');
    return fs.readFile(file, 'utf8');
  });
  ipcMain.handle('tabs:save', async (event, file, name, text) => {
    if (typeof text !== 'string' || text.length > 1_000_000) throw new Error('Script is too large');
    if (file) check(file);
    else {
      await fs.mkdir(folder, { recursive: true });
      const picked = await dialog.showSaveDialog(win(event), {
        defaultPath: path.join(folder, path.basename(String(name))), filters,
      });
      if (picked.canceled) return null;
      file = picked.filePath;
    }
    await fs.writeFile(file, text, 'utf8');
    return info(file);
  });
};
