#!/usr/bin/env bash
# Feature 10: build a Windows Visua.exe (folder build, Python not bundled)
set -euo pipefail
[ -f electron/main.cjs ] || { echo "Run this from the visua folder."; exit 1; }

# Keep temp files and caches off C:
mkdir -p /d/visua-cache/{tmp,builder}
export TEMP='D:/visua-cache/tmp' TMP='D:/visua-cache/tmp' ELECTRON_BUILDER_CACHE='D:/visua-cache/builder'

backup=".visua/backup/feature-10-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup"
cp package.json electron/*.cjs "$backup/"

# In the exe, user files live in VisuaData next to the app folder, so rebuilding keeps them.
cat > electron/root.cjs <<'EOF'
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
EOF

node - <<'EOF'
const fs = require('node:fs');
for (const name of fs.readdirSync('electron')) {
  if (!name.endsWith('.cjs') || name === 'root.cjs') continue;
  const file = `electron/${name}`;
  let text = fs.readFileSync(file, 'utf8')
    .replace(/path\.join\(__dirname, '\.\.', '(assets|outputs|my-scripts)'\)/g, "path.join(require('./root.cjs'), '$1')")
    .replace('cwd: root,', "cwd: require('./root.cjs'),");
  if (name === 'main.cjs' && !text.includes('./root.cjs')) text = "require('./root.cjs');\n" + text;
  fs.writeFileSync(file, text);
}

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
// Vite already bundles the UI libraries, so don't ship them twice.
pkg.devDependencies = { ...pkg.devDependencies, ...pkg.dependencies };
delete pkg.dependencies;
pkg.build = {
  appId: 'com.visua.app',
  productName: 'Visua',
  directories: { output: 'release' },
  files: ['dist/**', 'electron/**', 'python/**', '!**/__pycache__/**', 'package.json'],
  asar: false,
  electronDist: 'node_modules/electron/dist',
  electronLanguages: ['en-US'],
  win: { target: 'dir', signAndEditExecutable: false },
};
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
EOF

grep -qx 'release/' .gitignore || printf '\nrelease/\n' >> .gitignore
pnpm add -D electron-builder@25.1.8
pnpm exec vite build
pnpm exec electron-builder --win dir

mkdir -p release/VisuaData/my-scripts
if [ -d my-scripts ]; then cp -rn my-scripts/. release/VisuaData/my-scripts/ || true; fi
echo "Done: release/win-unpacked/Visua.exe"
