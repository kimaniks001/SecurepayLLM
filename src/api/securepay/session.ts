import type { AuthGateway, SessionTokensDto } from './auth';
import { assertSessionCurrent } from './http';

export type SessionTokens = SessionTokensDto;
export type SessionState = { status: 'signed-out' } | { status: 'signed-in'; tokens: SessionTokens };
type RefreshAuthority = Pick<AuthGateway, 'refresh'>;

/**
 * The single session boundary. Tokens live only in memory for this tab.
 * A scope identifies one locally established session, without interpreting its tokens.
 */
export function createSessionStore() {
  let state: SessionState = { status: 'signed-out' };
  let lifetime = new AbortController();
  let pending: { scope: AbortSignal; refresh: Promise<void> } | undefined;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(listener => listener());
  const isAccessTokenExpired = (skewMs = 15000): boolean =>
    state.status === 'signed-in' && Date.parse(state.tokens.accessTokenExpiresAt) - skewMs <= Date.now();

  function replace(next: SessionState) {
    const previous = lifetime;
    lifetime = new AbortController();
    state = next;
    pending = undefined;
    previous.abort();
    notify();
  }

  async function renew(scope: AbortSignal, refreshToken: string, auth: RefreshAuthority) {
    let tokens: SessionTokens;
    try {
      tokens = await auth.refresh(refreshToken);
    } catch (error) {
      assertSessionCurrent(scope);
      replace({ status: 'signed-out' });
      throw error;
    }
    assertSessionCurrent(scope);
    // The existing refresh contract authenticates continuation of this session.
    state = { status: 'signed-in', tokens };
    notify();
  }

  return {
    getSnapshot: (): SessionState => state,
    getScope: (): AbortSignal => lifetime.signal,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    getAccessToken: (): string | null => (state.status === 'signed-in' ? state.tokens.accessToken : null),
    setTokens: (tokens: SessionTokens) => replace({ status: 'signed-in', tokens }),
    clear: () => replace({ status: 'signed-out' }),
    isAccessTokenExpired,
    async refreshIfNeeded(auth: RefreshAuthority): Promise<void> {
      if (state.status !== 'signed-in' || !isAccessTokenExpired()) return;
      const scope = lifetime.signal;
      if (pending?.scope === scope) return pending.refresh;
      const refresh = renew(scope, state.tokens.refreshToken, auth).finally(() => {
        if (pending?.scope === scope) pending = undefined;
      });
      if (!scope.aborted) pending = { scope, refresh };
      return refresh;
    },
  };
}
export type SessionStore = ReturnType<typeof createSessionStore>;

/** A mounted client stays bound to its original scope across asynchronous callbacks. */
export function bindSessionScope(session: SessionStore, scope: AbortSignal): SessionStore {
  return {
    ...session,
    getScope: () => scope,
    setTokens: tokens => { assertSessionCurrent(scope); session.setTokens(tokens); },
    clear: () => { assertSessionCurrent(scope); session.clear(); },
    async refreshIfNeeded(auth) {
      assertSessionCurrent(scope);
      await session.refreshIfNeeded(auth);
      assertSessionCurrent(scope);
    },
  };
}

export function ensureFreshSession(session: SessionStore, auth: RefreshAuthority): Promise<void> {
  return session.refreshIfNeeded(auth);
}

/**
 * Refreshes the session before each named authenticated gateway call. A caller
 * already awaiting renewal or a result cannot continue after session replacement.
 */
export function withSessionRefresh<T extends object>(gateway: T, methods: readonly (keyof T)[], session: SessionStore, auth: RefreshAuthority): T {
  const wrapped = { ...gateway };
  for (const method of methods) {
    const original = gateway[method] as unknown as (...args: unknown[]) => Promise<unknown>;
    (wrapped[method] as unknown as (...args: unknown[]) => Promise<unknown>) = async (...args: unknown[]) => {
      const scope = session.getScope();
      assertSessionCurrent(scope);
      await ensureFreshSession(session, auth);
      assertSessionCurrent(scope);
      const result = await original.apply(gateway, args);
      assertSessionCurrent(scope);
      return result;
    };
  }
  return wrapped;
}
