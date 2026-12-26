import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAppServer, isValidDate, isoWeekInfo, extractTags, countWords } from './server.js';

// Unit checks
assert.equal(isValidDate('2026-12-25'), true);
assert.equal(isValidDate('2026-02-30'), false);
assert.equal(isValidDate('not-a-date'), false);
assert.deepEqual(isoWeekInfo('2026-12-25'), { isoYear: 2026, isoWeek: 52, weekday: 5 });
assert.deepEqual(extractTags('Felt calm after #Walk and #sleep! #walk'), ['walk', 'sleep']);
assert.equal(countWords('  one two   three  '), 3);
assert.equal(countWords(''), 0);

// Integration check against isolated temp directory
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daypile-test-'));
const server = createAppServer(tmpDir);

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const base = `http://127.0.0.1:${port}`;

try {
  // Unauthenticated access returns 401
  let res = await fetch(`${base}/api/entries`);
  assert.equal(res.status, 401);

  // Register user
  res = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'alice', password: 'secretpassword' }),
  });
  assert.equal(res.status, 201);
  const cookie = res.headers.get('set-cookie').split(';')[0];

  // Second registration is closed by default
  res = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'mallory', password: 'secretpassword' }),
  });
  assert.equal(res.status, 403);

  // HTTPS proxy header enables Secure cookie + HSTS
  res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'https' },
    body: JSON.stringify({ username: 'alice', password: 'secretpassword' }),
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('set-cookie'), /; Secure/);
  assert.ok(res.headers.get('strict-transport-security'));

  // Empty initial state
  res = await fetch(`${base}/api/entries`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 200);
  let data = await res.json();
  assert.equal(data.entries.length, 0);

  // Validation rejects out-of-range score and bad date
  res = await fetch(`${base}/api/entries/2026-12-25`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ score: 8, note: 'too high' }),
  });
  assert.equal(res.status, 400);

  res = await fetch(`${base}/api/entries/2026-99-99`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ score: 4, note: 'bad date' }),
  });
  assert.equal(res.status, 400);

  // Save valid entry
  res = await fetch(`${base}/api/entries/2026-12-25`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ score: 6, note: 'Energy: high\nGreat dinner with #family #rest' }),
  });
  assert.equal(res.status, 200);
  data = await res.json();
  assert.equal(data.entry.score, 6);
  assert.equal(data.entry.mood, 'good');
  assert.deepEqual(data.entry.tags, ['family', 'rest']);
  assert.equal(data.entry.isoWeek, 52);

  // Export contains schemaVersion + entry
  res = await fetch(`${base}/api/export`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 200);
  data = await res.json();
  assert.equal(data.schemaVersion, 1);
  assert.equal(data.count, 1);

  // Logout invalidates session
  res = await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: { Cookie: cookie } });
  assert.equal(res.status, 200);

  res = await fetch(`${base}/api/entries`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 401);

  // Login works again
  res = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'alice', password: 'secretpassword' }),
  });
  assert.equal(res.status, 200);
  const cookie2 = res.headers.get('set-cookie').split(';')[0];

  // Delete entry
  res = await fetch(`${base}/api/entries/2026-12-25`, { method: 'DELETE', headers: { Cookie: cookie2 } });
  assert.equal(res.status, 200);
  data = await res.json();
  assert.equal(data.deleted, true);

  console.log('All Daypile checks passed.');
} finally {
  server.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
