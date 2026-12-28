import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import electron from 'electron';

const server = await createServer();
await server.listen();
const app = spawn(electron, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_URL: server.resolvedUrls.local[0] },
});
app.on('exit', async (code) => { await server.close(); process.exit(code ?? 0); });
