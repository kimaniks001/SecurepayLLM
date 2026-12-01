import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `
      export * from './src/api/securepay/session';
      export { createHttpClient } from './src/api/securepay/http';
    `,
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { bindSessionScope, createSessionStore, createHttpClient, ensureFreshSession, withSessionRefresh } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

const tokens = (name, expired = false) => ({
  accessToken: 'synthetic-access-' + name,
  refreshToken: 'synthetic-refresh-' + name,
  accessTokenExpiresAt: expired ? '2000-01-01T00:00:00Z' : '2099-01-01T00:00:00Z',
  refreshTokenExpiresAt: '2099-01-01T00:00:00Z',
});
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const stale = { kind: 'aborted', code: 'SESSION_CHANGED' };

for (const resolution of ['success', 'failure']) {
  test('delayed ' + resolution + ' for A does not replace or sign out B', async () => {
    const session = createSessionStore();
    const response = deferred();
    session.setTokens(tokens('A', true));
    const operation = ensureFreshSession(session, { refresh: () => response.promise });
    const expected = assert.rejects(operation, stale);
    session.setTokens(tokens('B'));
    if (resolution === 'success') response.resolve(tokens('A-renewed'));
    else response.reject(new Error('Synthetic renewal rejection'));
    await expected;
    assert.equal(session.getAccessToken(), 'synthetic-access-B');
  });
}

test('sign-out during a pending refresh remains signed out', async () => {
  const session = createSessionStore();
  const response = deferred();
  session.setTokens(tokens('A', true));
  const pending = ensureFreshSession(session, { refresh: () => response.promise });
  const expected = assert.rejects(pending, stale);
  session.clear();
  response.resolve(tokens('A-renewed'));
  await expected;
  assert.equal(session.getSnapshot().status, 'signed-out');
});

test('concurrent refresh calls share one canonical result and retain the scope', async () => {
  const session = createSessionStore();
  session.setTokens(tokens('A', true));
  const prior = session.getScope?.();
  const response = deferred();
  const calls = [];
  let updates = 0;
  session.subscribe(() => updates++);
  const auth = { refresh: key => { calls.push(key); return response.promise; } };
  const first = ensureFreshSession(session, auth);
  const second = ensureFreshSession(session, auth);
  response.resolve(tokens('A-renewed'));
  await Promise.all([first, second]);
  assert.deepEqual(calls, ['synthetic-refresh-A']);
  assert.equal(updates, 1);
  assert.ok(prior && prior === session.getScope() && !prior.aborted);
  assert.equal(session.getAccessToken(), 'synthetic-access-A-renewed');
});

test('a queued authenticated call cannot dispatch as B when no refresh is needed', async () => {
  const session = createSessionStore();
  session.setTokens(tokens('A'));
  const credentials = [];
  const wrapped = withSessionRefresh({
    read: async () => { credentials.push(session.getAccessToken()); },
  }, ['read'], session, { refresh: () => assert.fail('Token is already current') });
  const expected = assert.rejects(wrapped.read(), stale);
  session.setTokens(tokens('B'));
  await expected;
  assert.deepEqual(credentials, []);
});

test('a queued authenticated call blocked on a refresh cannot dispatch as B', async () => {
  const session = createSessionStore();
  const response = deferred();
  session.setTokens(tokens('A', true));
  const credentials = [];
  const wrapped = withSessionRefresh({
    read: async () => { credentials.push(session.getAccessToken()); },
  }, ['read'], session, { refresh: () => response.promise });
  const expected = assert.rejects(wrapped.read(), stale);
  session.setTokens(tokens('B'));
  response.resolve(tokens('A-renewed'));
  await expected;
  assert.deepEqual(credentials, []);
});

test('an authenticated response is dropped after identity changes, even if the fetcher ignores abort', async () => {
  const session = createSessionStore();
  const response = deferred();
  session.setTokens(tokens('A'));
  let request;
  const client = createHttpClient('https://test-synthetic.securepay.ke', session.getAccessToken,
    async (_url, options) => { request = options; return response.promise; }, 15000, session.getScope);
  const expected = assert.rejects(client.request('/api/private-example', {auth:'required'}), stale);
  assert.equal(request.headers.get('authorization'), 'Bearer synthetic-access-A');
  session.setTokens(tokens('B'));
  response.resolve(Response.json({label:'synthetic private A'}));
  await expected;
  assert.equal(request.signal.aborted, true);
});

test('a retired Workspace client cannot start a request using the replacement credentials', async () => {
  const session = createSessionStore();
  session.setTokens(tokens('A'));
  const scope = session.getScope?.();
  let dispatches = 0;
  const client = createHttpClient('https://test-synthetic.securepay.ke', session.getAccessToken,
    async () => { dispatches++; return Response.json({}); }, 15000, () => scope);
  session.setTokens(tokens('B'));
  await assert.rejects(client.request('/api/private-example', {auth:'required'}), stale);
  await assert.rejects(client.request('/api/public-example', {auth:'none'}), stale);
  assert.equal(dispatches, 0);
});

test('the current session can renew and a later request uses its renewed credential', async () => {
  const session = createSessionStore();
  session.setTokens(tokens('A', true));
  const scope = session.getScope?.();
  const credentials = [];
  const client = createHttpClient('https://test-synthetic.securepay.ke', session.getAccessToken,
    async (_url, request) => { credentials.push(request.headers.get('authorization')); return Response.json({ok:true}); },
    15000, () => scope);
  const wrapped = withSessionRefresh({
    read: () => client.request('/api/private-example', {auth:'required'}),
  }, ['read'], session, { refresh: async () => tokens('A-renewed') });
  assert.deepEqual(await wrapped.read(), {ok:true});
  assert.deepEqual(credentials, ['Bearer synthetic-access-A-renewed']);
  assert.ok(scope && scope === session.getScope());
});

test('an authoritative refresh rejection clears only the still-current session', async () => {
  const session = createSessionStore();
  session.setTokens(tokens('A', true));
  const scope = session.getScope?.();
  const failure = new Error('Synthetic auth rejection');
  await assert.rejects(ensureFreshSession(session, { refresh: async () => { throw failure; } }), error => error === failure);
  assert.equal(session.getSnapshot().status, 'signed-out');
  assert.ok(scope?.aborted);
});

test('retired mounted callbacks cannot refresh, replace or clear the new account', async () => {
  const session = createSessionStore();
  session.setTokens(tokens('A'));
  const mounted = bindSessionScope ? bindSessionScope(session, session.getScope()) : session;
  session.setTokens(tokens('B', true));
  const auth = { refresh: () => assert.fail('A callback cannot refresh B credentials') };
  await assert.rejects(ensureFreshSession(mounted, auth), stale);
  assert.throws(() => mounted.clear(), stale);
  assert.throws(() => mounted.setTokens(tokens('A')), stale);
  assert.equal(session.getAccessToken(), 'synthetic-access-B');
});
