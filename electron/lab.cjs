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
