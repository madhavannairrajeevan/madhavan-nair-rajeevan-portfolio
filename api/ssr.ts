import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

type SsrFetchHandler = {
  fetch: (request: Request) => Promise<Response>;
};

let cachedHandler: SsrFetchHandler | null = null;

async function getSsrHandler(): Promise<SsrFetchHandler> {
  if (cachedHandler) return cachedHandler;
  const serverEntryPath = path.resolve(process.cwd(), 'dist/server/server.js');
  const mod = (await import(pathToFileURL(serverEntryPath).href)) as {
    default?: SsrFetchHandler;
    fetch?: (request: Request) => Promise<Response>;
  };
  const handler = mod.default && typeof mod.default.fetch === 'function' ? mod.default : mod;
  if (typeof handler.fetch !== 'function') {
    throw new Error('Built TanStack Start server entry does not expose a fetch handler.');
  }
  cachedHandler = { fetch: handler.fetch };
  return cachedHandler;
}

async function readBody(req: IncomingMessage): Promise<Buffer | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return chunks.length > 0 ? Buffer.concat(chunks) : undefined;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const ssr = await getSsrHandler();
    const protoHeader = req.headers['x-forwarded-proto'];
    const proto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader || 'https';
    const hostHeader = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
    const host = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
    const url = `${proto}://${host}${req.url || '/'}`;

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else {
        headers.set(key, value);
      }
    }

    const body = await readBody(req);
    const webRequest = new Request(url, {
      method: req.method || 'GET',
      headers,
      body: body ? new Uint8Array(body) : undefined,
    });

    const webResponse = await ssr.fetch(webRequest);
    res.statusCode = webResponse.status;

    const getSetCookie = (webResponse.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
    const setCookies = typeof getSetCookie === 'function' ? getSetCookie.call(webResponse.headers) : [];
    if (setCookies.length > 0) {
      res.setHeader('Set-Cookie', setCookies);
    }

    webResponse.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'set-cookie') return;
      res.setHeader(key, value);
    });

    const arrayBuffer = await webResponse.arrayBuffer();
    res.end(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error('[api/ssr] SSR rendering error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Internal Server Error');
  }
}
