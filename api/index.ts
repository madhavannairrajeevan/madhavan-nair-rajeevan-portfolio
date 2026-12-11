import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

type ExpressLikeHandler = (req: IncomingMessage, res: ServerResponse) => void;

let cachedApp: ExpressLikeHandler | null = null;

async function getApiApp(): Promise<ExpressLikeHandler> {
  if (cachedApp) return cachedApp;

  const builtEntry = path.resolve(process.cwd(), 'dist/api/server.mjs');
  const sourceEntry = path.resolve(process.cwd(), 'server.ts');
  const entryPath = fs.existsSync(builtEntry) ? builtEntry : sourceEntry;

  const mod = (await import(pathToFileURL(entryPath).href)) as {
    default?: ExpressLikeHandler;
    app?: ExpressLikeHandler;
  };
  const handler = mod.default || mod.app;
  if (typeof handler !== 'function') {
    throw new Error(`API server entry at ${entryPath} did not export an Express handler.`);
  }
  cachedApp = handler;
  return cachedApp;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const app = await getApiApp();
    app(req, res);
  } catch (err) {
    console.error('[api/index] API invocation error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'API server initialization failed.',
      })
    );
  }
}
