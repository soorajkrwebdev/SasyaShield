/**
 * Offline unit tests for market-data Edge Function authorization and workflow
 * security invariants. Imports the exact production helper from _shared so
 * tested behavior cannot drift from deployed code.
 *
 * Run: node --test scripts/test-market-data-auth.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  authorizeMarketDataRequest,
  constantTimeSecretEquals,
} from '../supabase/functions/_shared/marketDataAuth.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function makeRequest(headers = {}) {
  return new Request('https://example.supabase.co/functions/v1/market-data', {
    method: 'POST',
    headers,
  });
}

function makeAuthClient(usersByToken = {}) {
  const calls = [];
  return {
    calls,
    async getUser(token) {
      calls.push(token);
      if (Object.hasOwn(usersByToken, token)) {
        return { data: { user: usersByToken[token] }, error: null };
      }
      return { data: { user: null }, error: new Error('Invalid JWT') };
    },
  };
}

test('correct x-ingest-secret header is accepted without Bearer token', async () => {
  const authClient = makeAuthClient();
  const req = makeRequest({
    apikey: 'sb_publishable_example',
    'x-ingest-secret': 'ingest-secret-value-123456',
  });
  const ok = await authorizeMarketDataRequest(req, authClient, {
    serviceRoleKey: 'srv-role-secret',
    ingestSecret: 'ingest-secret-value-123456',
  });
  assert.equal(ok, true);
  assert.equal(authClient.calls.length, 0);
});

test('incorrect x-ingest-secret is rejected (including prefix/suffix/case)', async () => {
  const authClient = makeAuthClient({
    'operator-jwt': { app_metadata: { market_data_ingest: true } },
  });
  for (const wrong of [
    'wrong-secret',
    'ingest-secret-value-12345',
    'ingest-secret-value-1234567',
    'ingest-secret-value- 123456',
    'INGEST-SECRET-VALUE-123456',
  ]) {
    const req = makeRequest({
      'x-ingest-secret': wrong,
      Authorization: 'Bearer operator-jwt',
    });
    const ok = await authorizeMarketDataRequest(req, authClient, {
      serviceRoleKey: 'srv-role-secret',
      ingestSecret: 'ingest-secret-value-123456',
    });
    assert.equal(ok, false, `Expected wrong secret "${wrong}" to be rejected`);
  }
  assert.equal(authClient.calls.length, 0);
});

test('missing secret and missing authorization headers are rejected', async () => {
  const authClient = makeAuthClient();
  const req = makeRequest({ apikey: 'sb_publishable_example' });
  const ok = await authorizeMarketDataRequest(req, authClient, {
    serviceRoleKey: 'srv-role-secret',
    ingestSecret: 'ingest-secret-value-123456',
  });
  assert.equal(ok, false);
});

test('empty or whitespace configured MARKET_DATA_INGEST_SECRET rejects all x-ingest-secret requests', async () => {
  const authClient = makeAuthClient();
  for (const configured of ['', '   ', undefined, null]) {
    for (const provided of ['', '   ', 'anything', 'ingest-secret-value-123456']) {
      const req = makeRequest({ 'x-ingest-secret': provided });
      const ok = await authorizeMarketDataRequest(req, authClient, {
        serviceRoleKey: 'srv-role-secret',
        ingestSecret: configured,
      });
      assert.equal(ok, false);
    }
  }
});

test('empty configured serviceRoleKey rejects empty or dummy Bearer tokens', async () => {
  const authClient = makeAuthClient();
  for (const token of ['', '   ']) {
    const req = makeRequest({ Authorization: `Bearer ${token}` });
    const ok = await authorizeMarketDataRequest(req, authClient, {
      serviceRoleKey: '',
      ingestSecret: 'ingest-secret-value-123456',
    });
    assert.equal(ok, false);
  }
});

test('constantTimeSecretEquals rejects nullish/empty/whitespace diffs and matches equal UTF-8 secrets', async () => {
  assert.equal(await constantTimeSecretEquals('alpha-β-99', 'alpha-β-99'), true);
  assert.equal(await constantTimeSecretEquals('alpha-β-99', 'alpha-β-98'), false);
  assert.equal(await constantTimeSecretEquals('alpha-β-99', 'alpha-β-99 '), false);
  assert.equal(await constantTimeSecretEquals('', ''), false);
  assert.equal(await constantTimeSecretEquals('   ', '   '), false);
  assert.equal(await constantTimeSecretEquals(undefined, 'abc'), false);
  assert.equal(await constantTimeSecretEquals('abc', undefined), false);
});

test('existing human operator with app_metadata.market_data_ingest === true is still accepted', async () => {
  const authClient = makeAuthClient({
    'operator-jwt': { app_metadata: { market_data_ingest: true } },
  });
  const req = makeRequest({ Authorization: 'Bearer operator-jwt' });
  const ok = await authorizeMarketDataRequest(req, authClient, {
    serviceRoleKey: 'srv-role-secret',
    ingestSecret: undefined,
  });
  assert.equal(ok, true);
  assert.deepEqual(authClient.calls, ['operator-jwt']);
});

test('unauthorized human users and invalid tokens are rejected', async () => {
  const authClient = makeAuthClient({
    'regular-user': { app_metadata: {} },
    'false-flag-user': { app_metadata: { market_data_ingest: false } },
    'string-flag-user': { app_metadata: { market_data_ingest: 'true' } },
    'spoofed-user-metadata': {
      app_metadata: {},
      user_metadata: { market_data_ingest: true },
    },
    'null-user': null,
  });

  for (const token of [
    'regular-user',
    'false-flag-user',
    'string-flag-user',
    'spoofed-user-metadata',
    'null-user',
    'unknown-jwt',
  ]) {
    const req = makeRequest({ Authorization: `Bearer ${token}` });
    const ok = await authorizeMarketDataRequest(req, authClient, {
      serviceRoleKey: 'srv-role-secret',
      ingestSecret: 'ingest-secret-value-123456',
    });
    assert.equal(ok, false, `Expected token "${token}" to be rejected`);
  }

  const nonBearerReq = makeRequest({ Authorization: 'Basic dXNlcjpwYXNz' });
  assert.equal(
    await authorizeMarketDataRequest(nonBearerReq, authClient, {
      serviceRoleKey: 'srv-role-secret',
      ingestSecret: 'ingest-secret-value-123456',
    }),
    false,
  );
});

test('internal service-role Bearer caller remains accepted for server-to-server use', async () => {
  const authClient = makeAuthClient();
  const req = makeRequest({ Authorization: 'Bearer srv-role-secret' });
  const ok = await authorizeMarketDataRequest(req, authClient, {
    serviceRoleKey: 'srv-role-secret',
    ingestSecret: 'ingest-secret-value-123456',
  });
  assert.equal(ok, true);
  assert.equal(authClient.calls.length, 0);
});

test('deployment & workflow security invariants hold', () => {
  const configToml = fs.readFileSync(path.join(REPO_ROOT, 'supabase/config.toml'), 'utf8');
  assert.match(configToml, /\[functions\.market-data\]\s*\r?\nverify_jwt\s*=\s*true/);

  const edgeIndex = fs.readFileSync(
    path.join(REPO_ROOT, 'supabase/functions/market-data/index.ts'),
    'utf8',
  );
  assert.match(edgeIndex, /MARKET_DATA_INGEST_SECRET/);
  assert.match(edgeIndex, /authorizeMarketDataRequest/);

  const workflow = fs.readFileSync(
    path.join(REPO_ROOT, '.github/workflows/market-data-sync.yml'),
    'utf8',
  );
  assert.match(workflow, /secrets\.SUPABASE_URL/);
  assert.match(workflow, /secrets\.SUPABASE_PUBLISHABLE_KEY/);
  assert.match(workflow, /secrets\.MARKET_DATA_INGEST_SECRET/);
  assert.match(workflow, /'x-ingest-secret':\s*ingestSecret/);
  assert.match(workflow, /apikey:\s*publishableKey/);
  assert.doesNotMatch(workflow, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(workflow, /401.*403|NonRetryableHttpError/);
});
