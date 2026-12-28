const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const TIMEOUT_MS = 600_000;
let python = null;
let child = null;

// Pass only what Python needs, not the whole environment.
const env = { PYTHONIOENCODING: 'utf-8' };
for (const k of ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'HOME', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA']) {
  if (process.env[k]) env[k] = process.env[k];
}

const probe = ([cmd, ...args]) => new Promise((resolve) => {
  const code = 'import sys,importlib.util as u;print(sys.version.split()[0], int(u.find_spec("cv2") is not None))';
  execFile(cmd, [...args, '-c', code], { env, timeout: 10_000 }, (error, stdout) => {
    if (error) return resolve(null);
    const [version, cv] = stdout.trim().split(' ');
    resolve({ cmd, args, version, opencv: cv === '1' });
  });
});

async function detect() {
  const custom = process.env.VISUA_PYTHON;
  const list = custom ? [[custom]] : [['python'], ['py', '-3'], ['python3']];
  for (const candidate of list) {
    python = await probe(candidate);
    if (python) break;
  }
  return python && { version: python.version, opencv: python.opencv };
}

function run(code, send) {
  if (child || !python || typeof code !== 'string' || code.length > 1_000_000) return false;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visua-run-'));
  const script = path.join(dir, 'detection.py');
  fs.writeFileSync(script, code, 'utf8');
  const proc = spawn(python.cmd, [...python.args, '-u', path.join(root, 'python/worker/main.py')], { cwd: require('./root.cjs'), env });
  child = proc;
  let done = false;
  let buffer = '';
  const log = (stream, message) => send({ type: 'log', stream, message });
  const finish = (event) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    child = null;
    fs.rmSync(dir, { recursive: true, force: true });
    send(event);
  };
  const timer = setTimeout(() => { log('stderr', 'Timed out after 10 minutes.\n'); proc.kill(); }, TIMEOUT_MS);
  proc.stdout.setEncoding('utf8').on('data', (chunk) => {
    const lines = (buffer + chunk).split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      let event;
      try { event = JSON.parse(line); } catch { log('stdout', line + '\n'); continue; }
      if (event?.type === 'run_completed') finish(event);
      else if (['log', 'error_line'].includes(event?.type)) send(event);
    }
  });
  proc.stderr.setEncoding('utf8').on('data', (text) => log('stderr', text));
  proc.on('error', (e) => { log('stderr', e.message + '\n'); finish({ type: 'run_completed', status: 'error' }); });
  proc.on('close', (exit, signal) => finish({ type: 'run_completed', status: signal ? 'stopped' : 'error' }));
  proc.stdin.on('error', () => {});
  proc.stdin.write(JSON.stringify({ scriptPath: script }) + '\n');
  return true;
}

const stop = () => child?.kill();
const input = (text) => {
  if (child && typeof text === 'string' && text.length < 10_000) child.stdin.write(text + '\n');
};
module.exports = { detect, run, stop, input };
