require('./root.cjs');
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const worker = require('./worker.cjs');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 700,
    frame: false, backgroundColor: '#090B0D',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (process.env.VITE_DEV_URL) win.loadURL(process.env.VITE_DEV_URL);
  else win.loadFile(path.join(__dirname, '../dist/index.html'));
}

const actions = {
  minimize: (w) => w.minimize(),
  maximize: (w) => (w.isMaximized() ? w.unmaximize() : w.maximize()),
  close: (w) => w.close(),
};
ipcMain.on('window', (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win && Object.hasOwn(actions, action)) actions[action](win);
});
ipcMain.handle('python:detect', () => worker.detect());
ipcMain.handle('python:run', (event, code) =>
  worker.run(code, (message) => { if (!event.sender.isDestroyed()) event.sender.send('python:event', message); }));
ipcMain.on('python:stop', () => worker.stop());

app.whenReady().then(createWindow);
app.on('activate', () => BrowserWindow.getAllWindows().length || createWindow());
app.on('before-quit', () => worker.stop());
app.on('window-all-closed', () => process.platform !== 'darwin' && app.quit());
ipcMain.handle('python:symbols', require('./symbols.cjs'));
ipcMain.on('python:input', (_, text) => worker.input(text));
ipcMain.handle('image:import', require('./images.cjs'));
ipcMain.handle('image:compare', require('./compare.cjs'));
require('./files.cjs')(ipcMain);
require('./lab.cjs')(ipcMain);
