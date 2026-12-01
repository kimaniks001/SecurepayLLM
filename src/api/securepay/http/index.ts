import { apiBaseUrl } from '../../../config/securepay';

export type ErrorKind = 'http' | 'network' | 'timeout' | 'aborted' | 'invalid-response';
export class ApiError extends Error {
  constructor(
    public readonly kind: ErrorKind,
    message: string,
    public readonly status: number | null = null,
    public readonly code: string | null = null,
  ) { super(message); this.name = 'ApiError'; }
}
export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Authenticated private evidence bytes; never parse or cache as JSON. */
  responseKind?: 'json' | 'blob';
  auth?: 'none' | 'optional' | 'required';
  signal?: AbortSignal;
  /** Extra request headers (e.g. `Idempotency-Key`). Never used for Authorization/Content-Type. */
  headers?: Record<string, string>;
  /**
   * Entry Perfection Phase 2 -- a per-request wait for operations the server itself bounds above the default
   * (a KS001 turn, reading a source). A timeout still means "outcome unknown", never "failed": callers reconcile.
   */
  timeoutMs?: number;
}
export interface HttpClient { request<T>(path: string, options?: RequestOptions): Promise<T> }
export type AccessTokenProvider = () => string | null;
export type SessionScopeProvider = () => AbortSignal;

export function assertSessionCurrent(scope?: AbortSignal): void {
  if (scope?.aborted) throw new ApiError('aborted', 'The SecurePay session changed. Review the action before trying again.', null, 'SESSION_CHANGED');
}

/** No retries, token persistence, logging, or fixture imports. Idempotency belongs to each endpoint's body. */
export function createHttpClient(baseUrl: string, getAccessToken: AccessTokenProvider, fetcher: typeof fetch = fetch, timeoutMs = 15000, getSessionScope?: SessionScopeProvider): HttpClient {
  const validatedBaseUrl = apiBaseUrl(baseUrl);
  return {
    async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
      if (!path.startsWith('/api/') || path.includes('..') || path.includes('\\')) throw new Error('Invalid API path');
      const scope = getSessionScope?.();
      assertSessionCurrent(scope);
      const headers = new Headers({ Accept: options.responseKind === 'blob' ? 'application/octet-stream' : 'application/json' });
      const token = options.auth === 'none' ? null : getAccessToken();
      if (options.auth === 'required' && !token) throw new ApiError('http', 'Authentication required', 401, 'AUTHENTICATION_REQUIRED');
      if (token) headers.set('Authorization', `Bearer ${token}`);
      // KS001 Upgrade Phase 3 (Bring what you already have) -- a FormData body (a real file upload) is
      // sent AS-IS, never JSON.stringify'd, and its Content-Type (a multipart boundary the browser itself
      // generates) is never set here -- setting it manually would omit that boundary and corrupt the
      // request. An ordinary object body keeps the existing JSON contract exactly as before.
      const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
      if (options.body !== undefined && !isFormData) headers.set('Content-Type', 'application/json');
      if (options.headers) for (const [key, value] of Object.entries(options.headers)) headers.set(key, value);
      const controller = new AbortController();
      let timedOut = false;
      const abort = () => controller.abort();
      options.signal?.addEventListener('abort', abort, { once: true });
      scope?.addEventListener('abort', abort, { once: true });
      if (options.signal?.aborted) abort();
      const timer = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeoutMs ?? timeoutMs);
      let status: number | null = null;
      try {
        assertSessionCurrent(scope);
        const response = await fetcher(`${validatedBaseUrl}${path}`, {
          method: options.method ?? 'GET', headers,
          body: options.body === undefined ? undefined : isFormData ? (options.body as FormData) : JSON.stringify(options.body),
          signal: controller.signal, credentials: 'omit', cache: 'no-store', redirect: 'error',
        });
        assertSessionCurrent(scope);
        status = response.status;
        // Private authenticated evidence media must not be interpreted as JSON.
        // Enforce size even if a server or proxy reports an incorrect content length.
        if (response.ok && options.responseKind === 'blob') {
          const stated = Number(response.headers.get('content-length') || '0');
          if (Number.isFinite(stated) && stated > 12 * 1024 * 1024) {
            throw new ApiError('invalid-response', 'Evidence file exceeded the safe viewer limit', status);
          }
          const blob = await response.blob();
          assertSessionCurrent(scope);
          if (blob.size > 12 * 1024 * 1024) {
            throw new ApiError('invalid-response', 'Evidence file exceeded the safe viewer limit', status);
          }
          return blob as T;
        }
        const text = await response.text();
        assertSessionCurrent(scope);
        let data: unknown;
        try { data = text ? JSON.parse(text, (_key, value: unknown) => {
          if (typeof value === 'number' && (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
            throw new Error('Unsafe JSON integer');
          }
          return value;
        }) : undefined; } catch {
          if (response.ok) throw new ApiError('invalid-response', 'Invalid JSON response', status);
        }
        if (!response.ok) {
          const error = data && typeof data === 'object' ? data as Record<string, unknown> : {};
          throw new ApiError('http', typeof error.message === 'string' ? error.message : 'SecurePay request failed', status, typeof error.code === 'string' ? error.code : null);
        }
        if (!text && status !== 204) throw new ApiError('invalid-response', 'Empty API response', status);
        return data as T;
      } catch (error) {
        assertSessionCurrent(scope);
        if (error instanceof ApiError) throw error;
        if (timedOut) throw new ApiError('timeout', 'SecurePay request timed out', status);
        if (controller.signal.aborted) throw new ApiError('aborted', 'Request cancelled', status);
        throw new ApiError('network', 'SecurePay is unavailable', status);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', abort);
        scope?.removeEventListener('abort', abort);
      }
    },
  };
}
export const segment = (value: string): string => {
  if (!value || value === '.' || value === '..') throw new Error('Missing or invalid resource identifier');
  return encodeURIComponent(value);
};

export type RemoteState<T> =
  | { status: 'idle' | 'loading' | 'empty' }
  | { status: 'ready'; data: T }
  | { status: 'error'; error: ApiError };
