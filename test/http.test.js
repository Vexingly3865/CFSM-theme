import test from 'node:test';
import assert from 'node:assert/strict';
import { getConfig, getHistoryAll, getServer, getServers } from '../src/utils/api.js';
import { configureHttpAuth, getCachedTurnstileVerified } from '../src/utils/http.js';

const base = { index: 0, origin: 'https://monitor.invalid', isSameOrigin: true };
const remote = { index: 1, origin: 'https://second.invalid', isSameOrigin: false };

function fixture(t, respond, enabled = true) {
  const requests = [];
  const redirects = [];
  const values = new Map();
  const challenges = [];
  const mocks = {
    window: { location: { origin: base.origin, assign: url => redirects.push(url) } },
    document: { querySelector: () => null },
    localStorage: {
      getItem: key => values.get(key),
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    },
    fetch: async (url, { headers }) => {
      requests.push({ url, headers });
      return respond(url, headers);
    },
  };
  for (const [name, mock] of Object.entries(mocks)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value: mock, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  configureHttpAuth({
    turnstileEnabled: enabled,
    onNeedTurnstile: async () => {
      const token = 'fixture-' + challenges.length;
      challenges.push(token);
      return token;
    },
  });
  return { requests, redirects, values, challenges };
}

test('direct detail visits redeem one token and share the returned proof', async t => {
  const { requests, challenges } = fixture(t, (_, headers) =>
    Response.json({}, { headers: headers['X-Turnstile-Token'] ? { 'X-Turnstile-Verified': 'proof' } : {} }));
  await getConfig(base);
  await Promise.all([getServer('a', base), getHistoryAll('a', 0.167, base)]);
  assert.equal(challenges.length, 1);
  assert.deepEqual(requests.map(r => r.url), ['/api/config', '/api/server?id=a', '/api/history/all?id=a&hours=0.167']);
  assert.equal(requests[0].headers['X-Turnstile-Token'], undefined);
  assert.equal(requests[1].headers['X-Turnstile-Token'], challenges[0]);
  assert.equal(requests[2].headers['X-Turnstile-Verified'], 'proof');
  assert.equal(requests[2].headers['X-Turnstile-Token'], undefined);
});

test('without a reusable proof a spent token is never submitted again', async t => {
  const { requests } = fixture(t, () => Response.json({}));
  await getServers(base);
  await Promise.all([getServer('a', base), getHistoryAll('a', 0.167, base)]);
  assert.equal(requests.length, 3);
  const tokens = requests.map(r => r.headers['X-Turnstile-Token']);
  assert.ok(tokens.every(Boolean));
  assert.equal(new Set(tokens).size, 3);
});

test('verified responses stay with their own backend', async t => {
  const { requests, challenges } = fixture(t, url =>
    Response.json({ turnstile_verified: url.startsWith(remote.origin) ? 'other' : 'first' }));
  await Promise.all([getServers(base), getServers(remote)]);
  assert.equal(challenges.length, 2);
  assert.equal(requests[1].headers['X-Turnstile-Verified'], undefined);
  assert.equal(getCachedTurnstileVerified(base), 'first');
  assert.equal(getCachedTurnstileVerified(remote), 'other');
});

test('parallel 403s refresh expired proof once and persistent denials stop', async t => {
  let deny = false;
  const { requests, values, challenges } = fixture(t, (_, headers) => {
    if (deny || headers['X-Turnstile-Verified'] === 'expired') return Response.json({}, { status: 403 });
    return Response.json({ turnstile_verified: 'renewed' });
  });
  values.set('turnstile_verified', 'expired');
  await Promise.all([getServer('a', base), getHistoryAll('a', 0.167, base)]);
  assert.equal(requests.length, 4);
  assert.equal(challenges.length, 1);
  assert.equal(getCachedTurnstileVerified(base), 'renewed');
  deny = true;
  await assert.rejects(getHistoryAll('a', 0.5, base), { status: 403 });
  assert.equal(requests.length, 6);
  assert.equal(getCachedTurnstileVerified(base), '');
});

test('Turnstile off omits stored proofs and 401 redirects only once', async t => {
  const { requests, values, redirects, challenges } = fixture(t, () => Response.json({}, { status: 401 }), false);
  values.set('jwt_token', 'dummy');
  values.set('turnstile_verified', 'unused');
  const results = await Promise.allSettled([getServer('a', base), getHistoryAll('a', 0.167, base)]);
  assert.deepEqual(results.map(r => r.reason?.status), [401, 401]);
  assert.equal(requests[0].headers.Authorization, 'Bearer dummy');
  assert.ok(requests.every(r => !Object.keys(r.headers).some(k => k.startsWith('X-Turnstile'))));
  assert.equal(challenges.length, 0);
  assert.equal(values.has('jwt_token'), false);
  assert.deepEqual(redirects, ['/admin#/admin']);
});
