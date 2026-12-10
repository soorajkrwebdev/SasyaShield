/**
 * Operator & automation authorization for the market-data Edge Function.
 *
 * Extracted into _shared so unit tests exercise the exact production logic
 * without needing Deno, live Supabase Auth, or network access.
 *
 * Security model (defense in depth behind Supabase gateway `verify_jwt = true`):
 *   1. Dedicated automation secret via `x-ingest-secret` matched in constant time
 *      against `MARKET_DATA_INGEST_SECRET` (no database-wide service-role key needed
 *      in CI). Missing, empty, or whitespace-only configured secrets are rejected.
 *   2. Exact service-role credential via `Authorization: Bearer <token>` matched in
 *      constant time against `SUPABASE_SERVICE_ROLE_KEY` for server callers.
 *   3. Authenticated human operator JWT validated via `authClient.getUser(token)`
 *      with server-managed `app_metadata.market_data_ingest === true`.
 */

export interface AuthUserLookupResult {
  data: {
    user: {
      app_metadata?: Record<string, unknown> | null;
    } | null;
  };
  error: unknown;
}

export interface AuthGetUserClient {
  getUser(token: string): Promise<AuthUserLookupResult>;
}

export interface MarketDataAuthConfig {
  serviceRoleKey?: string | null;
  ingestSecret?: string | null;
}

const textEncoder = new TextEncoder();

/**
 * Constant-time comparison using fixed-length SHA-256 digests so neither
 * secret length nor matching prefix bytes leak through early returns.
 * Rejects empty or whitespace-only configured secrets unconditionally.
 */
export async function constantTimeSecretEquals(
  expectedSecret: string | null | undefined,
  providedSecret: string | null | undefined,
): Promise<boolean> {
  if (typeof expectedSecret !== 'string' || typeof providedSecret !== 'string') {
    return false;
  }
  if (expectedSecret.trim().length === 0 || providedSecret.length === 0) {
    return false;
  }

  const [expectedDigest, providedDigest] = await Promise.all([
    crypto.subtle.digest('SHA-256', textEncoder.encode(expectedSecret)),
    crypto.subtle.digest('SHA-256', textEncoder.encode(providedSecret)),
  ]);

  const expectedBytes = new Uint8Array(expectedDigest);
  const providedBytes = new Uint8Array(providedDigest);
  let diff = expectedBytes.length ^ providedBytes.length;
  for (let i = 0; i < expectedBytes.length; i++) {
    diff |= expectedBytes[i] ^ providedBytes[i];
  }
  return diff === 0;
}

export async function authorizeMarketDataRequest(
  request: Request,
  authClient: AuthGetUserClient,
  config: MarketDataAuthConfig,
): Promise<boolean> {
  if (request.headers.has('x-ingest-secret')) {
    const providedIngestSecret = request.headers.get('x-ingest-secret') ?? '';
    return constantTimeSecretEquals(config.ingestSecret, providedIngestSecret);
  }

  const authorization = request.headers.get('authorization') ?? '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token) return false;

  if (await constantTimeSecretEquals(config.serviceRoleKey, token)) {
    return true;
  }

  const { data, error } = await authClient.getUser(token);
  return !error && data.user?.app_metadata?.market_data_ingest === true;
}
