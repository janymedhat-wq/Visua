const { app } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

let root = path.join(__dirname, '..');
if (app.isPackaged) {
  root = path.join(path.dirname(process.execPath), '..', 'VisuaData');
  fs.mkdirSync(root, { recursive: true });
  app.setPath('userData', path.join(root, '.app'));
}
module.exports = root;
