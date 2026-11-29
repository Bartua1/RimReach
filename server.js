const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const store = require('./src/store');

const PORT = Number(process.env.PORT) || 3000;
// Default to 127.0.0.1 for local dev; set HOST=0.0.0.0 or your Tailscale IP in production.
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > 1_000_000) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.resolve(PUBLIC_DIR, `.${safePath}`);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // SPA fallback
        fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (fallbackErr, indexContent) => {
          if (fallbackErr) {
            res.writeHead(500);
            res.end('Server error');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(indexContent);
        });
        return;
      }
      res.writeHead(500);
      res.end('Server error');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;

  try {
    // Health endpoint for Tailscale / systemd / Docker monitoring
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, uptime: Math.round(process.uptime()) });
    }

    if (req.method === 'GET' && pathname === '/api/state') {
      return sendJson(res, 200, store.getFullState());
    }

    if (req.method === 'POST' && pathname === '/api/sessions') {
      const body = await readJsonBody(req);
      const result = store.addSession(body);
      return sendJson(res, 201, result);
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/sessions/')) {
      const id = decodeURIComponent(pathname.slice('/api/sessions/'.length));
      return sendJson(res, 200, store.deleteSession(id));
    }

    const exerciseUpdateMatch = pathname.match(/^\/api\/workouts\/([^/]+)\/exercises\/([^/]+)$/);
    if (req.method === 'PATCH' && exerciseUpdateMatch) {
      const [, workoutId, exerciseId] = exerciseUpdateMatch.map(decodeURIComponent);
      const body = await readJsonBody(req);
      const state = store.updateExercise(workoutId, exerciseId, body);
      if (!state) return sendJson(res, 404, { error: 'Workout or exercise not found' });
      return sendJson(res, 200, state);
    }

    const exerciseAddMatch = pathname.match(/^\/api\/workouts\/([^/]+)\/exercises$/);
    if (req.method === 'POST' && exerciseAddMatch) {
      const workoutId = decodeURIComponent(exerciseAddMatch[1]);
      const body = await readJsonBody(req);
      const state = store.addExercise(workoutId, body);
      if (!state) return sendJson(res, 404, { error: 'Workout not found' });
      return sendJson(res, 201, state);
    }

    if (req.method === 'POST' && pathname === '/api/jump-tests') {
      const body = await readJsonBody(req);
      return sendJson(res, 201, store.addJumpTest(body));
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/jump-tests/')) {
      const id = decodeURIComponent(pathname.slice('/api/jump-tests/'.length));
      return sendJson(res, 200, store.deleteJumpTest(id));
    }

    if (req.method === 'PATCH' && pathname === '/api/settings') {
      const body = await readJsonBody(req);
      return sendJson(res, 200, store.updateSettings(body));
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'API route not found' });
    }

    serveStatic(req, res, pathname);
  } catch (err) {
    sendJson(res, 400, { error: err.message || 'Bad request' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`RimReach Plyo Trainer running at http://${HOST}:${PORT}`);
});
