// Native file dialog; copies the picked image into assets/ without overwriting.
const { dialog, BrowserWindow } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const assets = path.join(require('./root.cjs'), 'assets');
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', bmp: 'image/bmp', webp: 'image/webp' };

module.exports = async (event) => {
  const picked = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: Object.keys(TYPES) }],
  });
  if (picked.canceled) return null;
  const source = picked.filePaths[0];
  const ext = path.extname(source).slice(1).toLowerCase();
  if (!TYPES[ext]) throw new Error('Unsupported image type');
  if ((await fs.stat(source)).size > 30 * 1024 * 1024) throw new Error('Image is larger than 30 MB');

  const data = await fs.readFile(source);
  // Plain ASCII names, because cv2.imread can fail on other characters on Windows.
  const base = path.basename(source, path.extname(source)).replace(/[^A-Za-z0-9_-]/g, '_') || 'image';
  await fs.mkdir(assets, { recursive: true });
  let name = `${base}.${ext}`;
  for (let i = 2; ; i++) {
    try {
      await fs.writeFile(path.join(assets, name), data, { flag: 'wx' });
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      name = `${base}-${i}.${ext}`;
    }
  }
  return { path: `assets/${name}`, url: `data:${TYPES[ext]};base64,${data.toString('base64')}` };
};
