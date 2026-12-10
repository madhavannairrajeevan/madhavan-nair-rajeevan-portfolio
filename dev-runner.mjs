import { spawn } from 'node:child_process';
import path from 'node:path';

const ssrPort = String(process.env.PORT || 3000);
const apiPort = String(process.env.API_PORT || 3001);

const tsxCli = path.resolve(import.meta.dirname, 'node_modules/tsx/dist/cli.mjs');
const viteCli = path.resolve(import.meta.dirname, 'node_modules/vite/bin/vite.js');

const sharedEnv = {
  ...process.env,
  API_PORT: apiPort,
};

const apiProc = spawn(process.execPath, [tsxCli, 'server.ts'], {
  stdio: 'inherit',
  env: {
    ...sharedEnv,
    NODE_ENV: 'production',
    PORT: apiPort,
  },
});

const viteProc = spawn(process.execPath, [viteCli, 'dev', '--port', ssrPort, '--host', '0.0.0.0'], {
  stdio: 'inherit',
  env: {
    ...sharedEnv,
    PORT: ssrPort,
  },
});

function shutdown(code = 0) {
  if (!apiProc.killed) apiProc.kill('SIGTERM');
  if (!viteProc.killed) viteProc.kill('SIGTERM');
  process.exit(code);
}

apiProc.on('exit', (code) => {
  shutdown(code ?? 1);
});

viteProc.on('exit', (code) => {
  shutdown(code ?? 0);
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
