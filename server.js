import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PORT = Number(process.env.PORT || 8099);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const USERNAME_RE = /^[a-zA-Z0-9._-]{2,32}$/;
const SESSION_COOKIE = 'daypile_session';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 10;
const ALLOW_REGISTRATION = process.env.ALLOW_REGISTRATION === 'true';
const FORCE_SECURE_COOKIE = process.env.SECURE_COOKIE === 'true';

const MOOD_LABELS = {
  1: 'awful',
  2: 'bad',
  3: 'below_average',
  4: 'average',
  5: 'above_average',
  6: 'good',
  7: 'great',
};

export function isValidDate(dateStr) {
  if (!DATE_RE.test(dateStr)) return false;
  const d = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dateStr;
}

export function isoWeekInfo(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return { isoYear: d.getUTCFullYear(), isoWeek: week, weekday: dayNum };
}

export function extractTags(note) {
  const matches = note.match(/#[\p{L}\p{N}_-]+/gu) || [];
  return [...new Set(matches.map((t) => t.slice(1).toLowerCase()))];
}

export function countWords(note) {
  const trimmed = note.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function enrichEntry(raw) {
  const { isoYear, isoWeek, weekday } = isoWeekInfo(raw.date);
  return {
    date: raw.date,
    score: raw.score,
    mood: MOOD_LABELS[raw.score] || raw.mood || null,
    note: raw.note,
    tags: raw.tags ?? extractTags(raw.note),
    wordCount: countWords(raw.note),
    isoYear,
    isoWeek,
    weekday,
    updatedAt: raw.updatedAt,
  };
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  // Atomic rename prevents half-written files on SD cards / power loss.
  const tmp = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, keyHex] = String(stored || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const key = Buffer.from(keyHex, 'hex');
  return derived.length === key.length && crypto.timingSafeEqual(derived, key);
}

function parseCookies(header) {
  const map = {};
  for (const part of String(header || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      map[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return map;
}

function readEntriesMap(filePath) {
  const raw = readJsonSafe(filePath, null);
  const map = new Map();
  if (raw && typeof raw === 'object' && Array.isArray(raw.entries)) {
    for (const e of raw.entries) {
      if (e && isValidDate(e.date)) map.set(e.date, enrichEntry(e));
    }
  }
  return map;
}

function writeEntriesMap(filePath, map) {
  const entries = [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
  writeJsonAtomic(filePath, { schemaVersion: 1, updatedAt: new Date().toISOString(), entries });
  return entries;
}

function sendJson(res, status, body, extraHeaders = {}) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1_000_000) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function isHttps(req) {
  if (FORCE_SECURE_COOKIE) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https' || Boolean(req.socket?.encrypted);
}

function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket?.remoteAddress || 'unknown';
}

function setSessionCookie(token, secure) {
  const secureAttr = secure ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}${secureAttr}`;
}

function clearSessionCookie(secure) {
  const secureAttr = secure ? '; Secure' : '';
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureAttr}`;
}

function applySecurityHeaders(res, secure) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

export function createAppServer(dataDir = DATA_DIR) {
  const usersFile = path.join(dataDir, 'users.json');
  const sessionsFile = path.join(dataDir, 'sessions.json');
  const legacyEntriesFile = path.join(dataDir, 'entries.json');
  const authAttempts = new Map();

  function isRateLimited(ip) {
    const now = Date.now();
    const entry = authAttempts.get(ip);
    if (!entry || entry.resetAt <= now) {
      authAttempts.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
      return false;
    }
    entry.count += 1;
    return entry.count > AUTH_MAX_ATTEMPTS;
  }

  function userEntriesFile(userId) {
    return path.join(dataDir, `entries-${userId}.json`);
  }

  function loadUsers() {
    return readJsonSafe(usersFile, { users: [] }).users || [];
  }

  function saveUsers(users) {
    writeJsonAtomic(usersFile, { users });
  }

  function loadSessions() {
    return readJsonSafe(sessionsFile, {});
  }

  function saveSessions(sessions) {
    writeJsonAtomic(sessionsFile, sessions);
  }

  function getAuthUser(req) {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (!token) return null;
    const sessions = loadSessions();
    const session = sessions[token];
    if (!session || session.expiresAt < Date.now()) {
      if (session) {
        delete sessions[token];
        saveSessions(sessions);
      }
      return null;
    }
    const user = loadUsers().find((u) => u.id === session.userId);
    return user ? { id: user.id, username: user.username, token } : null;
  }

  function createSession(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    const sessions = loadSessions();
    sessions[token] = { userId, expiresAt: Date.now() + SESSION_MAX_AGE * 1000 };
    saveSessions(sessions);
    return token;
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;
    const secure = isHttps(req);
    applySecurityHeaders(res, secure);

    try {
      if (pathname === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, { ok: true, users: loadUsers().length });
      }

      if (pathname === '/api/auth/me' && req.method === 'GET') {
        const user = getAuthUser(req);
        if (!user) return sendJson(res, 401, { error: 'Not signed in' });
        return sendJson(res, 200, { user: { id: user.id, username: user.username } });
      }

      if (pathname === '/api/auth/register' && req.method === 'POST') {
        if (isRateLimited(clientIp(req))) {
          return sendJson(res, 429, { error: 'Too many attempts. Try again in 15 minutes.' });
        }
        const users = loadUsers();
        if (users.length > 0 && !ALLOW_REGISTRATION) {
          return sendJson(res, 403, { error: 'Registration is closed.' });
        }
        const body = await readBody(req);
        const username = String(body.username || '').trim();
        const password = String(body.password || '');
        if (!USERNAME_RE.test(username)) {
          return sendJson(res, 400, { error: 'Username must be 2-32 characters (letters, numbers, ., _, -).' });
        }
        if (password.length < 6) {
          return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
        }
        if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
          return sendJson(res, 409, { error: 'Username is already taken.' });
        }
        const user = {
          id: crypto.randomBytes(8).toString('hex'),
          username,
          passwordHash: hashPassword(password),
          createdAt: new Date().toISOString(),
        };
        const isFirstUser = users.length === 0;
        users.push(user);
        saveUsers(users);

        // Migrate legacy single-user entries.json into the first account so nothing is lost.
        if (isFirstUser && fs.existsSync(legacyEntriesFile) && !fs.existsSync(userEntriesFile(user.id))) {
          fs.copyFileSync(legacyEntriesFile, userEntriesFile(user.id));
        }

        const token = createSession(user.id);
        return sendJson(
          res,
          201,
          { user: { id: user.id, username: user.username } },
          { 'Set-Cookie': setSessionCookie(token, secure) },
        );
      }

      if (pathname === '/api/auth/login' && req.method === 'POST') {
        const ip = clientIp(req);
        if (isRateLimited(ip)) {
          return sendJson(res, 429, { error: 'Too many attempts. Try again in 15 minutes.' });
        }
        const body = await readBody(req);
        const username = String(body.username || '').trim();
        const password = String(body.password || '');
        const user = loadUsers().find((u) => u.username.toLowerCase() === username.toLowerCase());
        if (!user || !verifyPassword(password, user.passwordHash)) {
          return sendJson(res, 401, { error: 'Invalid username or password.' });
        }
        authAttempts.delete(ip);
        const token = createSession(user.id);
        return sendJson(
          res,
          200,
          { user: { id: user.id, username: user.username } },
          { 'Set-Cookie': setSessionCookie(token, secure) },
        );
      }

      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
        if (token) {
          const sessions = loadSessions();
          if (sessions[token]) {
            delete sessions[token];
            saveSessions(sessions);
          }
        }
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie(secure) });
      }

      // Protected entry endpoints
      if (pathname.startsWith('/api/entries') || pathname === '/api/export') {
        const user = getAuthUser(req);
        if (!user) return sendJson(res, 401, { error: 'Please sign in first.' });
        const dataFile = userEntriesFile(user.id);

        if (pathname === '/api/entries' && req.method === 'GET') {
          const map = readEntriesMap(dataFile);
          const yearParam = url.searchParams.get('year');
          let entries = [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
          if (yearParam) {
            if (!/^\d{4}$/.test(yearParam)) return sendJson(res, 400, { error: 'Invalid year' });
            entries = entries.filter((e) => e.date.startsWith(`${yearParam}-`));
          }
          return sendJson(res, 200, { schemaVersion: 1, entries });
        }

        if (pathname === '/api/export' && req.method === 'GET') {
          const map = readEntriesMap(dataFile);
          const entries = [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
          const filename = `mood-journal-${user.username}-${new Date().toISOString().slice(0, 10)}.json`;
          return sendJson(
            res,
            200,
            { schemaVersion: 1, username: user.username, exportedAt: new Date().toISOString(), count: entries.length, entries },
            { 'Content-Disposition': `attachment; filename="${filename}"` },
          );
        }

        if (pathname.startsWith('/api/entries/')) {
          const date = decodeURIComponent(pathname.slice('/api/entries/'.length));
          if (!isValidDate(date)) return sendJson(res, 400, { error: 'Date must be YYYY-MM-DD' });

          if (req.method === 'PUT') {
            const body = await readBody(req);
            const score = Number(body.score);
            if (!Number.isInteger(score) || score < 1 || score > 7) {
              return sendJson(res, 400, { error: 'Score must be an integer from 1 (Awful) to 7 (Great)' });
            }
            const note = typeof body.note === 'string' ? body.note.trim() : '';
            if (note.length > 20_000) {
              return sendJson(res, 400, { error: 'Note exceeds 20,000 characters' });
            }
            const map = readEntriesMap(dataFile);
            const entry = enrichEntry({
              date,
              score,
              note,
              tags: extractTags(note),
              updatedAt: new Date().toISOString(),
            });
            map.set(date, entry);
            writeEntriesMap(dataFile, map);
            return sendJson(res, 200, { entry });
          }

          if (req.method === 'DELETE') {
            const map = readEntriesMap(dataFile);
            const existed = map.delete(date);
            if (existed) writeEntriesMap(dataFile, map);
            return sendJson(res, 200, { deleted: existed, date });
          }

          return sendJson(res, 405, { error: 'Method not allowed' });
        }
      }

      // Unknown API routes return JSON 404 instead of falling back to index.html
      if (pathname.startsWith('/api/')) {
        return sendJson(res, 404, { error: 'Not found' });
      }

      // Static files
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return sendJson(res, 405, { error: 'Method not allowed' });
      }
      const rel = pathname === '/' ? '/index.html' : pathname;
      const safePath = path.normalize(path.join(PUBLIC_DIR, rel));
      if (!safePath.startsWith(PUBLIC_DIR)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      const fileToServe = fs.existsSync(safePath) && fs.statSync(safePath).isFile()
        ? safePath
        : path.join(PUBLIC_DIR, 'index.html');
      const ext = path.extname(fileToServe);
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(fileToServe).pipe(res);
    } catch (err) {
      if (err.message === 'Invalid JSON' || err.message === 'Body too large') {
        return sendJson(res, 400, { error: err.message });
      }
      console.error(err);
      return sendJson(res, 500, { error: 'Internal server error' });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createAppServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Daypile mood tracker listening on http://localhost:${PORT} (data: ${DATA_DIR})`);
  });
}
