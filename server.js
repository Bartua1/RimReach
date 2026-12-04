const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createClerkClient } = require('@clerk/backend');

// Load local environment files on Node 22+ before reading process.env
if (typeof process.loadEnvFile === 'function') {
  for (const envFile of ['.env', '.env.local']) {
    const envPath = path.join(__dirname, envFile);
    if (fs.existsSync(envPath)) {
      try {
        process.loadEnvFile(envPath);
      } catch {}
    }
  }
}

const store = require('./src/store');

const PORT = Number(process.env.PORT) || 3000;
// Default to 127.0.0.1 for local dev; set HOST=0.0.0.0 or your Tailscale IP in production.
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');

const CLERK_PUBLISHABLE_KEY = process.env.CLERK_PUBLISHABLE_KEY || '';
const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY || '';
const clerkClient = CLERK_SECRET_KEY
  ? createClerkClient({
      secretKey: CLERK_SECRET_KEY,
      publishableKey: CLERK_PUBLISHABLE_KEY
    })
  : null;

const userEmailsCache = new Map();
const USER_EMAIL_CACHE_TTL_MS = 10 * 60 * 1000;

function toWebRequest(req) {
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || `${HOST}:${PORT}`).split(',')[0].trim();
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else {
      headers.set(key, value);
    }
  }
  return new Request(`${proto}://${host}${req.url}`, {
    method: req.method,
    headers
  });
}

async function getAuthenticatedUser(req) {
  if (!clerkClient) {
    const err = new Error('Clerk authentication is not configured on the server');
    err.statusCode = 503;
    throw err;
  }

  const requestState = await clerkClient.authenticateRequest(toWebRequest(req));
  if (!requestState.isAuthenticated) {
    return null;
  }

  const auth = requestState.toAuth();
  const userId = auth && auth.userId;
  if (!userId) return null;

  let cached = userEmailsCache.get(userId);
  if (!cached || (Date.now() - cached.fetchedAt) > USER_EMAIL_CACHE_TTL_MS) {
    try {
      const user = await clerkClient.users.getUser(userId);
      const emails = (user.emailAddresses || [])
        .map(e => e.emailAddress)
        .filter(Boolean);
      cached = { emails, fetchedAt: Date.now() };
      userEmailsCache.set(userId, cached);
    } catch {
      cached = { emails: [], fetchedAt: Date.now() };
    }
  }

  return { userId, emails: cached.emails };
}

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

function applyCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (!origin) return;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
}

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

  applyCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    // Health endpoint for Tailscale / systemd / Docker monitoring
    if (req.method === 'GET' && pathname === '/api/health') {
      const db = await store.checkDatabaseHealth();
      return sendJson(res, 200, {
        ok: true,
        storage: db.backend,
        uptime: Math.round(process.uptime())
      });
    }

    // Public frontend config (publishable key only — never secret key)
    if (req.method === 'GET' && pathname === '/api/config') {
      return sendJson(res, 200, {
        publishableKey: CLERK_PUBLISHABLE_KEY,
        storage: store.getStorageBackend()
      });
    }

    if (pathname.startsWith('/api/')) {
      const user = await getAuthenticatedUser(req);
      if (!user) {
        return sendJson(res, 401, { error: 'Authentication required' });
      }

      if (req.method === 'GET' && pathname === '/api/state') {
        return sendJson(res, 200, await store.getFullState(user));
      }

      if (req.method === 'POST' && pathname === '/api/state/import') {
        const body = await readJsonBody(req);
        const state = await store.importState(user, body.state || body, body.mode || 'merge');
        return sendJson(res, 200, state);
      }

      if (req.method === 'POST' && pathname === '/api/sessions') {
        const body = await readJsonBody(req);
        const result = await store.addSession(user, body);
        return sendJson(res, 201, result);
      }

      if (req.method === 'PATCH' && pathname.startsWith('/api/sessions/')) {
        const id = decodeURIComponent(pathname.slice('/api/sessions/'.length));
        const body = await readJsonBody(req);
        const state = await store.updateSession(user, id, body);
        if (!state) return sendJson(res, 404, { error: 'Session not found' });
        return sendJson(res, 200, state);
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/sessions/')) {
        const id = decodeURIComponent(pathname.slice('/api/sessions/'.length));
        return sendJson(res, 200, await store.deleteSession(user, id));
      }

      const exerciseUpdateMatch = pathname.match(/^\/api\/workouts\/([^/]+)\/exercises\/([^/]+)$/);
      if (req.method === 'PATCH' && exerciseUpdateMatch) {
        const [, workoutId, exerciseId] = exerciseUpdateMatch.map(decodeURIComponent);
        const body = await readJsonBody(req);
        const state = await store.updateExercise(user, workoutId, exerciseId, body);
        if (!state) return sendJson(res, 404, { error: 'Workout or exercise not found' });
        return sendJson(res, 200, state);
      }

      const exerciseAddMatch = pathname.match(/^\/api\/workouts\/([^/]+)\/exercises$/);
      if (req.method === 'POST' && exerciseAddMatch) {
        const workoutId = decodeURIComponent(exerciseAddMatch[1]);
        const body = await readJsonBody(req);
        const state = await store.addExercise(user, workoutId, body);
        if (!state) return sendJson(res, 404, { error: 'Workout not found' });
        return sendJson(res, 201, state);
      }

      if (req.method === 'POST' && pathname === '/api/jump-tests') {
        const body = await readJsonBody(req);
        return sendJson(res, 201, await store.addJumpTest(user, body));
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/jump-tests/')) {
        const id = decodeURIComponent(pathname.slice('/api/jump-tests/'.length));
        return sendJson(res, 200, await store.deleteJumpTest(user, id));
      }

      if (req.method === 'PATCH' && pathname === '/api/settings') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, await store.updateSettings(user, body));
      }

      if (req.method === 'PATCH' && pathname === '/api/basketball-schedule') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, await store.updateBasketballSchedule(user, body));
      }

      if (req.method === 'POST' && pathname === '/api/basketball-schedule/cancel-date') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, await store.setBasketballDateCancelled(user, body.date, Boolean(body.cancelled)));
      }

      if (req.method === 'POST' && pathname === '/api/basketball-schedule/cancel-week') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, await store.setBasketballWeekCancelled(user, body.weekStart || body.date, Boolean(body.cancelled)));
      }

      if (req.method === 'POST' && pathname === '/api/court-warmup') {
        const body = await readJsonBody(req);
        return sendJson(res, 200, await store.setCourtWarmup(user, body.date, Boolean(body.done)));
      }

      if (req.method === 'PATCH' && pathname.startsWith('/api/equipment/')) {
        const id = decodeURIComponent(pathname.slice('/api/equipment/'.length));
        const body = await readJsonBody(req);
        const state = await store.updateEquipment(user, id, body);
        if (!state) return sendJson(res, 404, { error: 'Equipment not found' });
        return sendJson(res, 200, state);
      }

      return sendJson(res, 404, { error: 'API route not found' });
    }

    serveStatic(req, res, pathname);
  } catch (err) {
    sendJson(res, err.statusCode || 400, { error: err.message || 'Bad request' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`RimReach Plyo Trainer running at http://${HOST}:${PORT} (storage: ${store.getStorageBackend()})`);
});
