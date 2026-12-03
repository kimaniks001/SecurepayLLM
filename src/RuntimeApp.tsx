import { clearMoneyRailPreference } from './features/money/handoff';
import { clearComposerDrafts } from './features/conversation/drafts';
import { conversationAccess } from './api/securepay/agent/continuity';
import { isOwnerTestingOrigin, isOwnerTestingWorkspaceEntry } from './features/experience/ownerTestingOrigin';
import { createPreviewWorkspaceGateways } from './features/living-workspace/previewWorkspaceGateways';
import { createPreviewAgentGateway } from './features/living-workspace/previewAgentGateway';
import { Phase1LivingWorkspacePreview } from './features/living-workspace/Phase1LivingWorkspacePreview';
import { workspaceReviewPage } from './features/living-workspace/reviewRoute';
import { retireRehearsalStorage } from './features/living-workspace/retireRehearsalStorage';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { storeAgreementEntry, storeEntryView, storeKs001EntryMessage, hasWorkspaceMoneyReturn, clearWorkspaceMoneyReturn, clearPrivateWorkspaceEntries } from './features/experience/entryIntent';
import { AgentExperience } from './features/agent/AgentExperience';
import { ActivationExperience } from './features/activation/ActivationExperience';
import { MoneyExperience } from './features/money/MoneyExperience';
import { HostedMoneySessionExperience } from './features/money/HostedMoneySessionExperience';
import { MoneyOperationsExperience } from './features/money/MoneyOperationsExperience';
import { SkillsInstituteExperience } from './features/skills/SkillsInstituteExperience';
import { RecipientExperience } from './features/recipient/RecipientExperience';
import { InvitationInboxExperience } from './features/invitation-inbox/InvitationInboxExperience';
import { SecureLinkExperience } from './features/securelink/SecureLinkExperience';
import { createInvitationInboxController } from './features/invitation-inbox/controller';
import { parseInvitationRoute, parseMyInvitationRoute } from './features/recipient/route';
import { parseLegacySharedShortLink, parseStoreOfferRoute } from './features/store/route';
import { SharedShortLinkResolver } from './features/store/SharedShortLinkResolver';
import { TrustProjectWelcome } from './features/trust/TrustProjectWelcome';
import { isTrustVisionPath, parseTrustProjectDoor, type TrustProjectDoorRoute } from './features/trust/route';
import { createSecurePayApi } from './api/securepay';
import { bindSessionScope, createSessionStore, withSessionRefresh } from './api/securepay/session';
import { MONEY_AUTHENTICATED_METHODS } from './api/securepay/money-refresh';
import { REVIEW_AUTHENTICATED_METHODS } from './api/securepay/agreement-review/refresh';
import { AUTHENTICATED_AGREEMENT_METHODS } from './api/securepay/agreements/refresh';
import { runtimeMode } from './config/securepay';
import type { AppView } from './types';

const session = createSessionStore();
let workspaceSessionEpoch = 0;
let observedScope = session.getScope();
let hadPrivateSession = false;
session.subscribe(() => {
  const next = session.getScope();
  if (next === observedScope) return;
  if (hadPrivateSession) {
    clearPrivateWorkspaceEntries();
    clearComposerDrafts();
    clearMoneyRailPreference();
    conversationAccess.forget();
  }
  hadPrivateSession = session.getSnapshot().status === 'signed-in';
  observedScope = next;
  workspaceSessionEpoch++;
});
let api: ReturnType<typeof createSecurePayApi> | undefined;
try { api = createSecurePayApi(import.meta.env.VITE_SECUREPAY_API_BASE_URL, session.getAccessToken, undefined, session.getScope); } catch { /* Missing configuration fails closed. */ }
const agentRefreshMethods = ['adoptHandoff', 'reviewHandoff', 'continueHandoff', 'useCurrentSource', 'bindStoreEnquiryContext', 'readStoreEnquiryContext', 'agreementWorkspaceView', 'createAccessGrant', 'switchAccessGrant'] as const;
const agentGateway = api ? withSessionRefresh(api.agent, agentRefreshMethods, session, api.auth) : undefined;
const agreementGateway = api ? withSessionRefresh(api.agreements, AUTHENTICATED_AGREEMENT_METHODS, session, api.auth) : undefined;
const moneyGateway = api ? withSessionRefresh(api.money, MONEY_AUTHENTICATED_METHODS.money, session, api.auth) : undefined;
const moneySnapshotGateway = api ? withSessionRefresh(api.moneySnapshot, MONEY_AUTHENTICATED_METHODS.moneySnapshot, session, api.auth) : undefined;
const storeRefreshMethods = ['myProfile', 'updateMyProfile', 'myOffers', 'createOffer', 'updateOffer', 'confirmAvailability', 'myDigitalAddress', 'saveMyDigitalAddress', 'businessDigitalAddress', 'saveBusinessDigitalAddress', 'updateBusinessProfile',
  'myFavourites', 'saveFavourite', 'removeFavourite', 'createStoreEnquiry',
  'myCustomerEnquiries', 'myStoreEnquiries', 'businessStoreEnquiries',
  'respondStoreEnquiry', 'respondBusinessStoreEnquiry', 'savedWorkForEnquiry',
  'personalEnquiryDraft', 'savePersonalEnquiryDraft', 'businessEnquiryDraft', 'saveBusinessEnquiryDraft'] as const;
const storeGateway = api ? withSessionRefresh(api.store, storeRefreshMethods, session, api.auth) : undefined;
const fulfilmentNeedsRefreshMethods = ['fromVision', 'fromAgreementObligation', 'get', 'matches', 'routes', 'miniAgreementReview', 'shareToCommunity'] as const;
const fulfilmentNeedsGateway = api ? withSessionRefresh(api.fulfilmentNeeds, fulfilmentNeedsRefreshMethods, session, api.auth) : undefined;
const circleGateway = api ? withSessionRefresh(api.circle, ['me'], session, api.auth) : undefined;
const communityGateway = api ? withSessionRefresh(api.community, ['create', 'feed', 'mine', 'get', 'close'], session, api.auth) : undefined;
const discoveryGateway = api ? withSessionRefresh(api.discovery, ['search'], session, api.auth) : undefined;
const masterGateway = api ? withSessionRefresh(api.master, ['designateSelf', 'createRequest', 'proposeCost', 'accept', 'decline', 'submitOpinion'], session, api.auth) : undefined;
const marketNetworkRefreshMethods = ['createRequest', 'myRequests', 'cancelRequest', 'candidates', 'selection', 'selectCandidate', 'relationship', 'openRelationship', 'relationshipLifecycle'] as const;
const marketNetworkGateway = api ? withSessionRefresh(api.marketNetwork, marketNetworkRefreshMethods, session, api.auth) : undefined;
const referralGateway = api ? withSessionRefresh(api.referral, ['myCode', 'redeem', 'myHistory', 'myLifetimeShare'], session, api.auth) : undefined;
const subscriptionGateway = api ? withSessionRefresh(api.subscription, ['myStatus', 'selectPlan', 'activationAgreement', 'establishActivationAgreement', 'confirmActivationAgreement', 'prepareCurrentBillingCycle', 'activationFundingStatus', 'prepareVerificationFunding', 'initiateVerificationTransfer', 'prepareReserveFunding', 'establishReviewReserve'], session, api.auth) : undefined;
const moneyAuthorityGateway = api ? withSessionRefresh(api.moneyAuthority, MONEY_AUTHENTICATED_METHODS.moneyAuthority, session, api.auth) : undefined;
const financialPartnerGateway = api ? withSessionRefresh(api.financialPartners, MONEY_AUTHENTICATED_METHODS.financialPartners, session, api.auth) : undefined;
const settlementDestinationGateway = api ? withSessionRefresh(api.settlementDestinations, MONEY_AUTHENTICATED_METHODS.settlementDestinations, session, api.auth) : undefined;
const moneySessionGateway = api ? withSessionRefresh(api.moneySession, MONEY_AUTHENTICATED_METHODS.moneySession, session, api.auth) : undefined;
const paymentIntentGateway = api ? withSessionRefresh(api.paymentIntent, MONEY_AUTHENTICATED_METHODS.paymentIntent, session, api.auth) : undefined;
const agreementReviewGateway = api ? withSessionRefresh(api.agreementReview, REVIEW_AUTHENTICATED_METHODS, session, api.auth) : undefined;
const paymentReleaseGateway = api ? withSessionRefresh(api.paymentRelease, MONEY_AUTHENTICATED_METHODS.paymentRelease, session, api.auth) : undefined;
const moneyOperationsGateway = api ? withSessionRefresh(api.moneyOperations, MONEY_AUTHENTICATED_METHODS.moneyOperations, session, api.auth) : undefined;
const skillsInstituteGateway = api ? withSessionRefresh(api.skillsInstitute, ['learn', 'mine', 'participation'], session, api.auth) : undefined;
const currencyCapabilityGateway = api ? withSessionRefresh(api.currencyCapability, MONEY_AUTHENTICATED_METHODS.currencyCapability, session, api.auth) : undefined;
const fxApplicationGateway = api ? withSessionRefresh(api.fxApplication, MONEY_AUTHENTICATED_METHODS.fxApplication, session, api.auth) : undefined;
const regulatedAccountsGateway = api ? withSessionRefresh(api.regulatedAccounts, MONEY_AUTHENTICATED_METHODS.regulatedAccounts, session, api.auth) : undefined;
const businessCurrencyCapabilityGateway = api ? withSessionRefresh(api.businessCurrencyCapability, MONEY_AUTHENTICATED_METHODS.businessCurrencyCapability, session, api.auth) : undefined;
const businessFxApplicationGateway = api ? withSessionRefresh(api.businessFxApplication, MONEY_AUTHENTICATED_METHODS.businessFxApplication, session, api.auth) : undefined;
const projectGateway = api ? withSessionRefresh(api.projects, ['create', 'list', 'get', 'update', 'archive', 'restore', 'addAgreement', 'removeAgreement', 'agreements', 'summary', 'calendar'], session, api.auth) : undefined;
const visionBoardGateway = api ? withSessionRefresh(api.visionBoard, ['shelves', 'items', 'get', 'create', 'update', 'lock', 'unlock', 'supersede', 'generateQuotation', 'generateInvoice', 'generateReceipt'], session, api.auth) : undefined;
const visionDreamGateway = api ? withSessionRefresh(api.visionDreams, ['create', 'mine', 'get', 'update'], session, api.auth) : undefined;
const settingsGateway = api ? withSessionRefresh(api.settings, ['get', 'update'], session, api.auth) : undefined;
const notificationsGateway = api ? withSessionRefresh(api.notifications, ['list', 'get', 'markRead', 'resolve', 'getPreferences', 'updatePreferences'], session, api.auth) : undefined;
const businessRefreshMethods = ['activate', 'get', 'members', 'inviteMember', 'acceptInvitation', 'removeMember'] as const;
const businessGateway = api ? withSessionRefresh(api.business, businessRefreshMethods, session, api.auth) : undefined;
// Phase 4D (API ADR-0024) -- Organization KS onboarding and representation (reads refresh the session; create reuses one key).
const organizationGateway = api ? withSessionRefresh(api.organization, ['mine', 'representation'], session, api.auth) : undefined;
const authorizationGateway = api ? withSessionRefresh(api.authorization, ['authoritySummary', 'initiateRoleAssignment', 'executeRoleAssignment', 'approveProtectedAction', 'rejectProtectedAction', 'createDelegation', 'revokeDelegation'], session, api.auth) : undefined;
const developerGateway = api ? withSessionRefresh(api.developer, ['registerApplication', 'getApplication', 'integrationCheck', 'suspendApplication', 'reactivateApplication', 'revokeApplication', 'issueCredential', 'rotateCredential', 'revokeCredential', 'registerWebhook', 'rotateWebhookSecret', 'webhookDeliveries', 'replayWebhookDelivery', 'issueSecureCode', 'revokeSecureCode'], session, api.auth) : undefined;
// The one external origin this app already has verified authority over — see adapters.ts `media()`.
const trustedMediaOrigin = api ? new URL(api.baseUrl).origin : null;

// Vite removes the unreachable fixture import from production builds.
const FixtureApp = import.meta.env.DEV && import.meta.env.VITE_SECUREPAY_MODE === 'fixture'
  ? lazy(() => import('./App')) : null;

/**
 * The invitation token lives only in the URL hash fragment (so the frontend host's own URL/access
 * log never sees it, and no local/session storage copy is made) for exactly as long as this recipient
 * view needs it. SecurePayAPI itself still receives the raw token by contract, as a path segment in
 * `GET /api/v1/agreement-invitations/{token}` and its `/join` — that is unavoidable backend authority,
 * not something this route choice claims to prevent.
 */
function useInvitationToken(): [string | null, () => void] {
  const [token, setToken] = useState(() => (typeof window === 'undefined' ? null : parseInvitationRoute(window.location.hash)));
  useEffect(() => {
    const onHashChange = () => setToken(parseInvitationRoute(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const clear = () => { window.location.hash = ''; setToken(null); };
  return [token, clear];
}

/**
 * PHASE 4 NEXT SLICE (Section 7/8) — the authenticated-owner counterpart: an invitation opened from
 * Home's "Invitations for you" by id, never a raw token. See `parseMyInvitationRoute`'s own doctrine.
 */
function useMyInvitationRoute(): [string | null, () => void] {
  const [invitationId, setInvitationId] = useState(() => (typeof window === 'undefined' ? null : parseMyInvitationRoute(window.location.hash)));
  useEffect(() => {
    const onHashChange = () => setInvitationId(parseMyInvitationRoute(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const clear = () => { window.location.hash = ''; setInvitationId(null); };
  return [invitationId, clear];
}

/** Same hash-route seam as useInvitationToken, for the public Offer deep link (see features/store/route.ts). */
function useStoreOfferRoute() {
  const [route, setRoute] = useState(() => (typeof window === 'undefined' ? null : parseStoreOfferRoute(window.location.hash)));
  useEffect(() => {
    const onHashChange = () => setRoute(parseStoreOfferRoute(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  return route;
}

/** Activation is a first-class, non-secret route. No Agreement or payment identifiers are put in the URL. */
function useActivationRoute(): [boolean, () => void] {
  const matches = () => typeof window !== 'undefined' && /^#\/?activate\/?$/.test(window.location.hash);
  const [active, setActive] = useState(matches);
  useEffect(() => {
    const onHashChange = () => setActive(matches());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const clear = () => { window.location.hash = ''; setActive(false); };
  return [active, clear];
}

/**
 * KS001 Upgrade Phase 4 final convergence (Section 3/4) — the Invitations surface is a first-class,
 * non-secret route (no invitation id in this URL — that only ever appears via `#/my-invitations/{id}`,
 * see `useMyInvitationRoute`), reached from Home's "View all invitations" doorway and from
 * `OPEN_INVITATIONS` notifications.
 */
function useInvitationInboxRoute(): [boolean, () => void] {
  const matches = () => typeof window !== 'undefined' && /^#\/?invitations\/?$/.test(window.location.hash);
  const [active, setActive] = useState(matches);
  useEffect(() => {
    const onHashChange = () => setActive(matches());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const clear = () => { window.location.hash = ''; setActive(false); };
  return [active, clear];
}

/** Money is a first-class, non-secret route -- no Agreement or payment identifiers are put in the URL. */
function useMoneyRoute(): [boolean, () => void] {
  const matches = () => typeof window !== 'undefined' && /^#\/?money\/?$/.test(window.location.hash);
  const [active, setActive] = useState(matches);
  useEffect(() => {
    const onHashChange = () => setActive(matches());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const clear = () => { window.location.hash = ''; setActive(false); };
  return [active, clear];
}

/** Skills Institute is a first-class, non-secret route. Learning/certification authority remains server-owned. */
function useSkillsRoute(): [boolean, () => void] {
  const matches = () => typeof window !== 'undefined' && /^#\/?skills\/?$/.test(window.location.hash);
  const [active, setActive] = useState(matches);
  useEffect(() => {
    const onHashChange = () => setActive(matches());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const clear = () => { window.location.hash = ''; setActive(false); };
  return [active, clear];
}

/** Deliberate, non-secret direct entries for the three human surfaces that live inside AgentExperience. */
function useDirectSurfaceRoute(): AppView | null {
  const parse = (): AppView | null => {
    if (typeof window === 'undefined') return null;
    if (/^#\/?store\/?$/.test(window.location.hash)) return 'store';
    if (window.location.hash === '#/store/open') return 'store';
    if (/^#\/store\/enquiry\/[0-9a-f-]{36}\/(?:buyer|trader)$/.test(window.location.hash)) return 'store';
    if (/^#\/(?:shop|s)\/[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/.test(window.location.hash)) return 'store';
    if (/^#\/?(?:vision|vision-board)\/?$/.test(window.location.hash)) return 'vision-board';
    if (/^#\/?community\/?$/.test(window.location.hash)) return 'community';
    return null;
  };
  const [view, setView] = useState<AppView | null>(parse);
  useEffect(() => {
    const onHashChange = () => setView(parse());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  return view;
}

/** Money operations is a first-class, non-secret route for support/ops roles -- read-only, gated server-side by REGULATED_PARTNER_READ. */
function useMoneyOperationsRoute(): [boolean, () => void] {
  const matches = () => typeof window !== 'undefined' && /^#\/?money-operations\/?$/.test(window.location.hash);
  const [active, setActive] = useState(matches);
  useEffect(() => {
    const onHashChange = () => setActive(matches());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const clear = () => { window.location.hash = ''; setActive(false); };
  return [active, clear];
}

const SECURE_LINK_PATH_PATTERN = /^\/(?:securelink|s|r|k|w|g)\/([^/]+)\/?$/;
const SECURE_LINK_HASH_PATTERN = /^#\/?(?:securelink|s|r|k|w|g)\/([^/]+)\/?$/;

/**
 * KS001 Upgrade Phase 5 (SecureLink & Money Continuation, Section 8) — the public SecureLink route.
 * The slug is the ONLY identifier ever in this URL (never an Agreement id) — it is exactly what the
 * server-issued `publicUrl` already carries, never reconstructed client-side.
 *
 * KS001 Upgrade Phase 5 continuation (Slice 5) — also accepted the backend's own real path-prefix
 * shape (`PublicLocatorUrlBuilder`/`PublicPathClass#pathPrefix`: `s`/`r`/`k`/`w`/`g`) as a HASH form
 * (`#/r/{slug}`), so a hand-typed or locally-shared link would still resolve.
 *
 * KS001 Upgrade Phase 5 — UR-141 closure (routing alignment): `PublicLocatorUrlBuilder` has always
 * built a CLEAN pathname URL (`{baseUrl}/{prefix}/{slug}`, no `#`) — this is the actual shape every
 * genuinely server-issued `publicUrl` carries once a production base URL is configured. This hook was
 * checking only `window.location.hash`, so a real production link (`https://securepay.ke/r/{slug}`)
 * would never have matched here at all — a genuine routing mismatch, found and closed by this pass
 * before any production deployment. The canonical pathname form is now checked FIRST (matching
 * doctrine: new server-issued links use the clean form); the legacy hash form is checked second,
 * purely for backward compatibility with old/local/shared links, and never becomes canonical. Both
 * forms converge on the exact same slug and the exact same `SecureLinkExperience`/backend digest
 * lookup below — no duplicate authority, and the path prefix itself is navigation only (Section 8 of
 * the closure mandate): the backend's own locator lookup remains the sole authority on product type,
 * regardless of which prefix a URL was typed or shared with.
 */
function useSecureLinkRoute(): [string | null, () => void] {
  const parse = () => {
    if (typeof window === 'undefined') return null;
    const pathMatch = SECURE_LINK_PATH_PATTERN.exec(window.location.pathname);
    if (pathMatch) return decodeURIComponent(pathMatch[1]);
    const hashMatch = SECURE_LINK_HASH_PATTERN.exec(window.location.hash);
    return hashMatch ? decodeURIComponent(hashMatch[1]) : null;
  };
  const [slug, setSlug] = useState(parse);
  useEffect(() => {
    const onChange = () => setSlug(parse());
    window.addEventListener('hashchange', onChange);
    window.addEventListener('popstate', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
      window.removeEventListener('popstate', onChange);
    };
  }, []);
  const clear = () => {
    if (typeof window !== 'undefined') {
      window.location.hash = '';
      // A canonical pathname route leaves no hash to clear -- reset the path itself, without a
      // full reload, so leaving a clean-path SecureLink returns to the ordinary application shell.
      if (SECURE_LINK_PATH_PATTERN.test(window.location.pathname)) {
        window.history.replaceState(null, '', '/');
      }
    }
    setSlug(null);
  };
  return [slug, clear];
}

/** Dedicated Trust Project public doorway. SecurePay root and action links remain unchanged. */
function useTrustProjectDoor(): [TrustProjectDoorRoute | null, () => void] {
  const parse = () => {
    if (typeof window === 'undefined') return null;
    return parseTrustProjectDoor(window.location.pathname, window.location.search, window.location.hash);
  };
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onChange = () => setRoute(parse());
    window.addEventListener('hashchange', onChange);
    window.addEventListener('popstate', onChange);
    return () => {
      window.removeEventListener('hashchange', onChange);
      window.removeEventListener('popstate', onChange);
    };
  }, []);
  const clear = () => {
    if (typeof window !== 'undefined') {
      const isTrustPath = /^\/(?:trust|trust-project)\/?$/.test(window.location.pathname);
      const isTrustHash = /^#\/?(?:trust|trust-project)(?:\/|\?|$)/.test(window.location.hash);
      if (isTrustPath) window.history.replaceState(null, '', '/');
      if (isTrustHash) window.location.hash = '';
    }
    setRoute(null);
  };
  return [route, clear];
}

/** Hosted Money session route -- #/money-session/{token}. The token lives only in the hash, like the invitation token. */
function useMoneySessionRoute(): string | null {
  const parse = () => {
    if (typeof window === 'undefined') return null;
    const match = /^#\/?money-session\/([^/]+)\/?$/.exec(window.location.hash);
    return match ? decodeURIComponent(match[1]) : null;
  };
  const [token, setToken] = useState(parse);
  useEffect(() => {
    const onHashChange = () => setToken(parse());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  return token;
}

/**
 * This *draft preview deployment* must open the approved Living Workspace as its
 * home, not the retired AgentExperience homepage. Production remains routed by
 * existing rules until real API/identity integration is independently certified.
 * Explicit invitation, activation, recovery, and regulated-money routes are never
 * captured by this rule. No token-bearing route is inspected or rewritten.
 */
export function isCandidateWorkspaceEntry(hash:string,hostname:string):boolean {
  // Isolated staging must default to the APPROVED Living Workspace, not the
  // retired AgentExperience homepage. Never change the production securepay.ke
  // root route implicitly; production rollout requires separate owner approval.
  const host=hostname.toLowerCase();
  const isPreview=host.endsWith('.vercel.app');
  const isIsolatedStaging=host.endsWith('.securepay.ke')
    && /(?:^|[.-])(?:staging|sandbox|qa|test)(?:[.-]|$)/.test(host);
  return (isPreview || isIsolatedStaging)
    && (hash==='' || hash==='#' || hash==='#/' || /^#\/?sign-(?:in|up)\/?$/.test(hash));
}
/**
 * A signed-in #/store is a tool route INSIDE the canonical Living Workspace.
 * A public #/s/{slug}, public offer link or signed-out Store stays a standalone
 * trader-owned/public surface, never a member's private KS001 workspace.
 */
export function isAuthenticatedStoreWorkspaceEntry(hash: string, status: string): boolean {
  return status === 'signed-in' &&
    (/^#\/store\/?$/.test(hash) ||
      /^#\/store\/enquiry\/[0-9a-f-]{36}\/(?:buyer|trader)$/.test(hash));
}
function createWorkspaceClients(scope: AbortSignal, onPreviewHost: boolean) {
  const scopedSession = bindSessionScope(session, scope);
  if (!api) return { scopedSession };
  const workspaceApi = createSecurePayApi(api.baseUrl, session.getAccessToken, undefined, scopedSession.getScope);
  let previewAgentGateway: ReturnType<typeof createPreviewAgentGateway> | undefined;
  let previewWorkspaceGateways: ReturnType<typeof createPreviewWorkspaceGateways> | undefined;
  if (onPreviewHost) {
    try {
      previewAgentGateway = createPreviewAgentGateway(api.baseUrl, session.getAccessToken, scopedSession.getScope);
      previewWorkspaceGateways = createPreviewWorkspaceGateways(api.baseUrl, session.getAccessToken, scopedSession.getScope);
    } catch { /* An unsupported preview origin never falls back to a live gateway. */ }
  }
  const auth = workspaceApi.auth;
  const agentGateway = withSessionRefresh(workspaceApi.agent, agentRefreshMethods, scopedSession, auth);
  const store = withSessionRefresh(workspaceApi.store, storeRefreshMethods, scopedSession, auth);
  const liveWorkspaceGateways = onPreviewHost ? undefined : {
    auth, agent: agentGateway,
    dreams: withSessionRefresh(workspaceApi.visionDreams, ['create', 'mine', 'get', 'update'], scopedSession, auth),
    community: withSessionRefresh(workspaceApi.community, ['create', 'feed', 'mine', 'get', 'close'], scopedSession, auth),
    agreements: withSessionRefresh(workspaceApi.agreements, AUTHENTICATED_AGREEMENT_METHODS, scopedSession, auth),
    stores: store,
    financialPartners: withSessionRefresh(workspaceApi.financialPartners, MONEY_AUTHENTICATED_METHODS.financialPartners, scopedSession, auth),
    moneySnapshot: withSessionRefresh(workspaceApi.moneySnapshot, MONEY_AUTHENTICATED_METHODS.moneySnapshot, scopedSession, auth),
    media: null,
  };
  const storeIntegration = {
    gateway: store,
    businessGateway: withSessionRefresh(workspaceApi.business, businessRefreshMethods, scopedSession, auth),
    marketNetworkGateway: withSessionRefresh(workspaceApi.marketNetwork, marketNetworkRefreshMethods, scopedSession, auth),
    fulfilmentNeedsGateway: withSessionRefresh(workspaceApi.fulfilmentNeeds, fulfilmentNeedsRefreshMethods, scopedSession, auth),
    auth, trustedMediaOrigin,
  };
  return { scopedSession, agentGateway, previewAgentGateway, previewWorkspaceGateways, liveWorkspaceGateways, storeIntegration };
}

// Canonical builds contain no executable Store review catalogue.
const StoreReviewEntry = import.meta.env.VITE_SECUREPAY_STORE_REVIEW === 'true'
  ? lazy(() => import('./review/StoreReviewEntry')) : null;
function subscribeToReviewRoute(notify: () => void) {
  window.addEventListener('hashchange', notify);
  window.addEventListener('popstate', notify);
  window.addEventListener('pageshow', notify);
  return () => {
    window.removeEventListener('hashchange', notify);
    window.removeEventListener('popstate', notify);
    window.removeEventListener('pageshow', notify);
  };
}
function currentReviewPage() {
  if (!StoreReviewEntry || typeof window === 'undefined') return null;
  return workspaceReviewPage(window.location.hostname, window.location.hash,
    import.meta.env.VITE_SECUREPAY_OFFLINE_PACKAGE === 'true' && !api);
}

export default function RuntimeApp() {
  useEffect(retireRehearsalStorage, []);
  const reviewPage = useSyncExternalStore(subscribeToReviewRoute, currentReviewPage, () => null);
  const sessionState = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const ownerTestingReady = typeof window !== 'undefined' && !!api &&
    isOwnerTestingOrigin(api.baseUrl, window.location.origin, import.meta.env.VITE_SECUREPAY_OWNER_TESTING_ORIGIN);
  const trustVision = typeof window !== 'undefined' && isTrustVisionPath(window.location.pathname);
  const matchingWorkspace = useCallback(() => !trustVision && typeof window !== 'undefined' &&
    (/^#\/?preview\/living-workspace(?:\/(?:work|vision|circle|community|store|human-journeys))?\/?$/.test(window.location.hash) ||
      isCandidateWorkspaceEntry(window.location.hash,window.location.hostname) ||
      (ownerTestingReady && isOwnerTestingWorkspaceEntry(window.location.hash)) ||
      isAuthenticatedStoreWorkspaceEntry(window.location.hash,sessionState.status)), [ownerTestingReady, sessionState.status, trustVision]);
  const scope = useSyncExternalStore(session.subscribe, session.getScope, session.getScope);
  const onPreviewHost = typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');
  const workspace = useMemo(() => createWorkspaceClients(scope, onPreviewHost), [scope, onPreviewHost]);
  const [phase1Preview, setPhase1Preview] = useState(matchingWorkspace);
  useEffect(() => {
    const syncPreview = () => setPhase1Preview(matchingWorkspace());
    syncPreview();
    window.addEventListener('hashchange', syncPreview);
    return () => window.removeEventListener('hashchange', syncPreview);
  }, [matchingWorkspace]);
  const [invitationToken, clearInvitationToken] = useInvitationToken();
  const [myInvitationId, clearMyInvitationId] = useMyInvitationRoute();
  const [invitationInboxRoute, clearInvitationInboxRoute] = useInvitationInboxRoute();
  // KS001 Upgrade Phase 4 final convergence (Section 3/4) -- created once, matching the same
  // parent-creates-controller convention AgentExperience uses for notificationsController.
  const [invitationInboxController] = useState(() => agreementGateway && createInvitationInboxController(agreementGateway));
  const storeOfferRoute = useStoreOfferRoute();
  const [activationRoute, clearActivationRoute] = useActivationRoute();
  const [moneyRoute, clearMoneyRoute] = useMoneyRoute();
  const [skillsRoute, clearSkillsRoute] = useSkillsRoute();
  const directSurfaceRoute = useDirectSurfaceRoute();
  const sharedShortLink = typeof window !== 'undefined' ? parseLegacySharedShortLink(window.location.hash) : null;
  const [moneyOperationsRoute, clearMoneyOperationsRoute] = useMoneyOperationsRoute();
  const [secureLinkSlug, clearSecureLinkSlug] = useSecureLinkRoute();
  const moneySessionToken = useMoneySessionRoute();
  const [trustProjectDoor, clearTrustProjectDoor] = useTrustProjectDoor();
  let mode;
  try { mode = runtimeMode(import.meta.env.VITE_SECUREPAY_MODE, import.meta.env.PROD); }
  catch { return <Unavailable />; }
  // Never send an OTP/signup write via a preview pointed at production.
  // In-memory identity flows are enabled only against an explicitly named SecurePay staging origin.
  const identityStagingReady = ownerTestingReady || (!!api && (() => {
    const host=new URL(api.baseUrl).hostname.toLowerCase();
    return host.endsWith('.securepay.ke') && /(?:^|[.-])(?:staging|sandbox|qa|test)(?:[.-]|$)/.test(host);
  })());
  // Production's actual Living Workspace must use the SAME authenticated
  // real API clients as the rest of SecurePay. The Vercel preview retains its
  // explicit safe relay and may not silently write to a production API.
  const { previewAgentGateway, previewWorkspaceGateways, liveWorkspaceGateways } = workspace;
  if (reviewPage && StoreReviewEntry) return <Suspense fallback={<p role="status">Loading review…</p>}>
    <StoreReviewEntry key={reviewPage + workspaceSessionEpoch} page={reviewPage} session={workspace.scopedSession} />
  </Suspense>;
  if (phase1Preview) return <Phase1LivingWorkspacePreview
    key={workspaceSessionEpoch}
    gateway={onPreviewHost ? previewAgentGateway : workspace.agentGateway}
    workspaceGateways={onPreviewHost ? previewWorkspaceGateways : liveWorkspaceGateways}
    storeIntegration={!onPreviewHost || identityStagingReady ? workspace.storeIntegration : undefined}
    identityStagingReady={identityStagingReady} session={workspace.scopedSession} />;
  if (mode === 'fixture' && FixtureApp) {
    return <Suspense fallback={<p role="status">Loading preview…</p>}><FixtureApp /></Suspense>;
  }
  if (invitationToken) {
    // Keyed so a token change while mounted (hash navigation to a different invitation) always
    // starts a fresh recipient controller instead of reusing one closed over the previous token.
    return api && agreementGateway
      ? <RecipientExperience key={invitationToken} token={invitationToken} gateway={agreementGateway} auth={api.auth} session={session} onLeave={clearInvitationToken} />
      : <Unavailable />;
  }
  if (myInvitationId) {
    // PHASE 4 NEXT SLICE (Section 7/8) — same RecipientExperience, same Join machine, entered by a
    // self-scoped invitation id from Home's "Invitations for you" instead of a raw token.
    return api && agreementGateway
      ? <RecipientExperience key={myInvitationId} invitationId={myInvitationId} gateway={agreementGateway} auth={api.auth} session={session} onLeave={clearMyInvitationId} />
      : <Unavailable />;
  }
  if (invitationInboxRoute) {
    return api && invitationInboxController
      ? <InvitationInboxExperience
          controller={invitationInboxController}
          onLeave={clearInvitationInboxRoute}
          onReview={invitationId => { window.location.hash = `#/my-invitations/${encodeURIComponent(invitationId)}`; }}
        />
      : <Unavailable />;
  }
  // Old #/s/{slug} aliases collide: they were legitimately used by BOTH
  // public Digital Stores and pre-existing Agreement SecureLinks. Do not let
  // SecureLink's pathname/hash parser steal a published Store (or vice versa).
  // Resolve both existing public authority endpoints, then choose a distinct
  // #/shop or #/securelink URL. Both-found requires explicit visitor choice.
  if (sharedShortLink) return api && storeGateway && agreementGateway
    ? <SharedShortLinkResolver key={sharedShortLink} slug={sharedShortLink}
        store={storeGateway} agreement={agreementGateway} />
    : <Unavailable />;
  if (secureLinkSlug) {
    return api && agreementGateway
      ? <SecureLinkExperience key={secureLinkSlug} slug={secureLinkSlug} gateway={agreementGateway} auth={api.auth} session={session} onLeave={clearSecureLinkSlug} />
      : <Unavailable />;
  }
  if (activationRoute) {
    return api && subscriptionGateway
      ? <ActivationExperience gateway={subscriptionGateway} auth={api.auth} session={session} onLeave={clearActivationRoute} />
      : <Unavailable />;
  }
  if (moneySessionToken) {
    return api && moneySessionGateway
      ? <HostedMoneySessionExperience key={moneySessionToken} token={moneySessionToken} gateway={moneySessionGateway} auth={api.auth} session={session} />
      : <Unavailable />;
  }
  if (moneyOperationsRoute) {
    return api && moneyOperationsGateway
      ? <MoneyOperationsExperience gateway={moneyOperationsGateway} onLeave={clearMoneyOperationsRoute} />
      : <Unavailable />;
  }
  if (moneyRoute) {
    return api && moneyAuthorityGateway && financialPartnerGateway && settlementDestinationGateway && agreementGateway && moneyGateway && paymentReleaseGateway && paymentIntentGateway && currencyCapabilityGateway && fxApplicationGateway && regulatedAccountsGateway && businessCurrencyCapabilityGateway && businessFxApplicationGateway && moneySnapshotGateway
      ? <MoneyExperience
          gateways={{ moneyAuthority: moneyAuthorityGateway, financialPartners: financialPartnerGateway, settlementDestinations: settlementDestinationGateway, agreements: agreementGateway, money: moneyGateway, paymentRelease: paymentReleaseGateway, paymentIntent: paymentIntentGateway, currencyCapability: currencyCapabilityGateway, fxApplication: fxApplicationGateway, regulatedAccounts: regulatedAccountsGateway, businessCurrencyCapability: businessCurrencyCapabilityGateway, businessFxApplication: businessFxApplicationGateway, moneySnapshot: moneySnapshotGateway }}
          auth={api.auth}
          session={session}
          onLeave={() => {
             if(hasWorkspaceMoneyReturn()){
               window.location.hash='#/preview/living-workspace/work';
               return;
             }
             clearMoneyRoute();
           }}
          onNavigate={view => {
            if (view === 'money') return;
            clearWorkspaceMoneyReturn();
            storeEntryView(view);
            clearMoneyRoute();
          }}
          onAskKs001={() => {
            clearWorkspaceMoneyReturn();
            storeKs001EntryMessage('I’m on SecurePay Money. Explain which real SecurePay products, services or capabilities may help around the Agreement and this Money stage. Do not claim current financial authority, payment readiness, fees, release rights or executable actions unless SecurePay can verify them.');
            clearMoneyRoute();
          }}
          onOpenAgreement={agreementId => {
            clearWorkspaceMoneyReturn();
            storeAgreementEntry(agreementId);
            clearMoneyRoute();
          }}
        />
      : <Unavailable />;
  }
  if (skillsRoute) {
    return skillsInstituteGateway
      ? <SkillsInstituteExperience
          gateway={skillsInstituteGateway}
          session={session}
          onLeave={clearSkillsRoute}
          onNavigate={view => {
            if (view === 'skills') return;
            storeEntryView(view);
            clearSkillsRoute();
          }}
        />
      : <Unavailable />;
  }
  if (trustProjectDoor) {
    const interest = trustProjectDoor.interest;
    const leaveTrustDoor = () => clearTrustProjectDoor();
    return (
      <TrustProjectWelcome
        interest={interest}
        onGoSecurePay={() => {
          leaveTrustDoor();
          window.location.hash = '';
        }}
        onJoin={() => {
          leaveTrustDoor();
          window.location.hash = interest ? `#/join?interest=${encodeURIComponent(interest)}` : '#/join';
        }}
      />
    );
  }
  if (directSurfaceRoute) storeEntryView(directSurfaceRoute);
  return api && agentGateway && agreementGateway && moneyGateway && agreementReviewGateway && storeGateway && fulfilmentNeedsGateway && circleGateway && communityGateway && discoveryGateway && masterGateway && marketNetworkGateway && referralGateway && projectGateway && visionBoardGateway && visionDreamGateway && settingsGateway && businessGateway && authorizationGateway && developerGateway && notificationsGateway && subscriptionGateway
    ? <AgentExperience key={directSurfaceRoute ?? 'app'} trustVision={trustVision} gateway={agentGateway} agreementGateway={agreementGateway} moneyGateway={moneyGateway} paymentReleaseGateway={paymentReleaseGateway} agreementReviewGateway={agreementReviewGateway} storeGateway={storeGateway} fulfilmentNeedsGateway={fulfilmentNeedsGateway} circleGateway={circleGateway} communityGateway={communityGateway} discoveryGateway={discoveryGateway} masterGateway={masterGateway} marketNetworkGateway={marketNetworkGateway} referralGateway={referralGateway} projectGateway={projectGateway} visionBoardGateway={visionBoardGateway} visionDreamGateway={visionDreamGateway} settingsGateway={settingsGateway} businessGateway={businessGateway} organizationGateway={organizationGateway} authorizationGateway={authorizationGateway} developerGateway={developerGateway} notificationsGateway={notificationsGateway} subscriptionGateway={subscriptionGateway} auth={api.auth} session={session} initialStoreOfferRoute={storeOfferRoute} trustedMediaOrigin={trustedMediaOrigin} />
    : <Unavailable />;
}
function Unavailable() {
  return <main className="min-h-screen bg-cream-50 text-forest-800 flex items-center justify-center p-6">
    <div role="status" className="max-w-md text-center">
      <h1 className="font-display text-2xl">SecurePay is unavailable</h1>
      <p className="mt-3 text-sand-600">Please try again later.</p>
    </div>
  </main>;
}
