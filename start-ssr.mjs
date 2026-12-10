import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ssrPort = Number(process.env.PORT || 3000);
const apiPort = Number(process.env.API_PORT || (ssrPort === 3001 ? 3002 : 3001));

const distClientDir = path.resolve(import.meta.dirname, 'dist/client');
const distServerEntry = path.resolve(import.meta.dirname, 'dist/server/server.js');
const tsxCli = path.resolve(import.meta.dirname, 'node_modules/tsx/dist/cli.mjs');

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
};

const apiProc = spawn(process.execPath, [tsxCli, 'server.ts'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(apiPort),
  },
});

async function waitForApiReady(retries = 60) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${apiPort}/api/health`);
      if (res.ok) return;
    } catch {
      // Wait for Express API listener to come up.
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Express API did not become ready on port ${apiPort}`);
}

function shouldProxyToApi(pathname) {
  return (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/sitemap.xml' ||
    pathname === '/robots.txt'
  );
}

function proxyToExpress(req, res) {
  const proxyReq = http.request(
    {
      hostname: '127.0.0.1',
      port: apiPort,
      path: req.url || '/',
      method: req.method,
      headers: {
        ...req.headers,
        host: req.headers.host || `127.0.0.1:${ssrPort}`,
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    }
  );
  proxyReq.on('error', (err) => {
    console.error('[start-ssr] API proxy error:', err);
    if (!res.headersSent) {
      res.statusCode = 502;
      res.end('Bad Gateway');
    }
  });
  req.pipe(proxyReq, { end: true });
}

function tryServeStatic(pathname, req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  const relative = decodedPath.replace(/^\/+/, '');
  if (!relative) return false;
  const candidate = path.resolve(distClientDir, relative);
  if (!candidate.startsWith(distClientDir + path.sep)) return false;
  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) return false;

  const ext = path.extname(candidate).toLowerCase();
  res.statusCode = 200;
  res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
  res.setHeader(
    'Cache-Control',
    pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
  );
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  fs.createReadStream(candidate).pipe(res);
  return true;
}

async function readRequestBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return chunks.length > 0 ? Buffer.concat(chunks) : undefined;
}

async function main() {
  if (!fs.existsSync(distServerEntry)) {
    throw new Error('Missing dist/server/server.js. Run "npm run build" first.');
  }

  process.env.API_PORT = String(apiPort);
  process.env.API_BASE_URL = process.env.API_BASE_URL || `http://127.0.0.1:${apiPort}`;

  await waitForApiReady();

  const serverModule = await import(pathToFileURL(distServerEntry).href);
  const ssrHandler =
    serverModule.default && typeof serverModule.default.fetch === 'function'
      ? serverModule.default
      : serverModule;

  const httpServer = http.createServer(async (req, res) => {
    try {
      const host = req.headers.host || `127.0.0.1:${ssrPort}`;
      const parsedUrl = new URL(req.url || '/', `http://${host}`);

      if (shouldProxyToApi(parsedUrl.pathname)) {
        proxyToExpress(req, res);
        return;
      }

      if (tryServeStatic(parsedUrl.pathname, req, res)) {
        return;
      }

      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          for (const item of value) headers.append(key, item);
        } else {
          headers.set(key, value);
        }
      }

      const body = await readRequestBody(req);
      const webRequest = new Request(parsedUrl.toString(), {
        method: req.method || 'GET',
        headers,
        body: body ? new Uint8Array(body) : undefined,
      });

      const webResponse = await ssrHandler.fetch(webRequest);
      res.statusCode = webResponse.status;

      const setCookies =
        typeof webResponse.headers.getSetCookie === 'function'
          ? webResponse.headers.getSetCookie()
          : [];
      if (setCookies.length > 0) {
        res.setHeader('Set-Cookie', setCookies);
      }

      webResponse.headers.forEach((value, key) => {
        if (key.toLowerCase() === 'set-cookie') return;
        res.setHeader(key, value);
      });

      const buffer = Buffer.from(await webResponse.arrayBuffer());
      res.end(buffer);
    } catch (err) {
      console.error('[start-ssr] Request failed:', err);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.end('Internal Server Error');
      }
    }
  });

  httpServer.listen(ssrPort, '0.0.0.0', () => {
    console.log(`[start-ssr] SSR server listening on http://127.0.0.1:${ssrPort} (API on ${apiPort})`);
  });

  const shutdown = (code = 0) => {
    httpServer.close(() => {
      if (!apiProc.killed) apiProc.kill('SIGTERM');
      process.exit(code);
    });
  };

  apiProc.on('exit', (code) => {
    shutdown(code ?? 1);
  });
  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
}

main().catch((err) => {
  console.error(err);
  if (!apiProc.killed) apiProc.kill('SIGTERM');
  process.exit(1);
});
