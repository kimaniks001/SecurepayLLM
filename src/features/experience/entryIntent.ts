import type { AppView } from '../../types';
import type { OfferDraftFields } from '../../components/OfferBuilderView';

let pendingView: AppView | null = null;
let pendingKs001Message: string | null = null;
type PrivateEntry = { id: string; expiresAt: number };
const privateEntryWindowMs = 60_000;
let pendingAgreementId: PrivateEntry | null = null;

function privateEntry(id: string): PrivateEntry {
  return {id, expiresAt: Date.now() + privateEntryWindowMs};
}

function freshId(entry: PrivateEntry | null): string | null {
  return entry && Date.now() < entry.expiresAt ? entry.id : null;
}

/**
 * One-shot in-memory navigation hints for leaving the dedicated Money route and re-entering
 * the main application shell. These are UX continuity only: never persisted, never URL encoded,
 * never authority, and consumed immediately by AgentExperience.
 */
export function storeEntryView(view: AppView) {
  pendingView = view;
}

export function consumeEntryView(): AppView | null {
  const value = pendingView;
  pendingView = null;
  if ((value === 'agreement-detail' && pendingAgreementId && !freshId(pendingAgreementId)) ||
      (value === 'vision-board' && pendingDreamId && !freshId(pendingDreamId)) ||
      (value === 'community' && pendingCircleId && !freshId(pendingCircleId))) return null;
  return value;
}

export function storeKs001EntryMessage(message: string) {
  pendingKs001Message = message.trim() || null;
}

export function consumeKs001EntryMessage(): string | null {
  const value = pendingKs001Message;
  pendingKs001Message = null;
  return value;
}

export function storeAgreementEntry(agreementId: string) {
  pendingView = 'agreement-detail';
  const id = agreementId.trim();
  pendingAgreementId = id ? privateEntry(id) : null;
}

export function consumeAgreementEntry(): string | null {
  const value = freshId(pendingAgreementId);
  pendingAgreementId = null;
  return value;
}

/**
 * Structural S2: an ID-only, one-shot bridge into the EXISTING authorised
 * Dream and named-Circle screens. No private title/content/token is stored,
 * no URL exposes the ID, and the receiving service independently rechecks
 * ownership / membership. Never infer authority from an entry hint.
 */
let pendingDreamId: PrivateEntry | null = null;
let pendingCircleId: PrivateEntry | null = null;

export function storeDreamEntry(dreamId: string): void {
  const clean = dreamId.trim();
  if (!clean) throw new Error('A Dream ID is required');
  pendingDreamId = privateEntry(clean);
  pendingView = 'vision-board';
}
export function consumeDreamEntry(): string | null {
  const id = freshId(pendingDreamId);
  pendingDreamId = null;
  return id;
}
export function storeCircleEntry(circleId: string): void {
  const clean = circleId.trim();
  if (!clean) throw new Error('A Circle ID is required');
  pendingCircleId = privateEntry(clean);
  pendingView = 'community';
}
export function consumeCircleEntry(): string | null {
  const id = freshId(pendingCircleId);
  pendingCircleId = null;
  return id;
}

/** One-shot ID-only navigation to a real Community LIVE object.
 * No post body, author identity or permission travels with the hint. */
let pendingCommunityObjectId:string|null=null;
export function storeCommunityObjectEntry(objectId:string):void {
  const id=objectId.trim();
  if(!id)throw Error('A Community object ID is required');
  pendingCommunityObjectId=id;
  pendingView='community';
}
export function consumeCommunityObjectEntry():string|null {
  const id=pendingCommunityObjectId;
  pendingCommunityObjectId=null;
  return id;
}

/** One-shot tab-memory-only return from SecurePay Money to the Living Workspace.
 * Only the server conversation ID is kept, never in URL or persistent storage.
 * Re-entry must re-authorise with the real KS001 controller. */
let workspaceMoneyReturn: {conversationId:string|null} | null = null;
export function storeWorkspaceMoneyReturn(conversationId:string|null):void {
  workspaceMoneyReturn={conversationId:conversationId?.trim() || null};
}
export function hasWorkspaceMoneyReturn():boolean { return workspaceMoneyReturn!==null; }
export function consumeWorkspaceMoneyReturn():{conversationId:string|null}|null {
  const hint=workspaceMoneyReturn;workspaceMoneyReturn=null;return hint;
}
export function clearWorkspaceMoneyReturn():void { workspaceMoneyReturn=null; }

/**
 * Deliberate, reversible bridge between the existing KS001 work screen and
 * the opt-in Living Workspace. An ID-only hint is held for a single immediate
 * navigation in this tab: no local/session storage, query string, token, user
 * data, participant or Agreement authority is transferred.
 *
 * The receiver MUST read the server as the current signed-in identity. A
 * consumed hint cannot confer access or create/accept an Agreement.
 */
let pendingLivingWorkspaceConversation: string | null = null;
let pendingKs001ConversationReturn: string | null = null;

export function storeLivingWorkspaceEntry(conversationId: string): void {
  const id = conversationId.trim();
  if (!id) throw new Error('An existing KS001 conversation is required');
  pendingLivingWorkspaceConversation = id;
}
export function consumeLivingWorkspaceEntry(): string | null {
  const id = pendingLivingWorkspaceConversation;
  pendingLivingWorkspaceConversation = null;
  return id;
}
export function storeKs001ConversationReturn(conversationId: string): void {
  const id = conversationId.trim();
  if (!id) throw new Error('An existing KS001 conversation is required');
  pendingKs001ConversationReturn = id;
}
export function consumeKs001ConversationReturn(): string | null {
  const id = pendingKs001ConversationReturn;
  pendingKs001ConversationReturn = null;
  return id;
}

/**
 * A promise resolving from resumeConversation is NOT proof of authorisation:
 * history/context errors are converted into an error snapshot by the canonical
 * controller. The UI must see a fresh, non-null, matching server context.
 */
export function authorisedResumedConversation(
  expectedId: string,
  state: { conversationId: string | null; context: {status: string; data: unknown} },
): boolean {
  return !!expectedId && state.conversationId === expectedId
      && state.context.status === 'ready' && state.context.data !== null && state.context.data !== undefined;
}

/**
 * One-shot, tab-memory only handoff for a trader who describes an offer before
 * obtaining a KS Number. No cookie, URL, localStorage or server write.
 * The user must review and explicitly submit the draft AFTER signing in.
 * This is intentionally lost if the tab is fully closed.
 */
let firstStoreOffer: OfferDraftFields | null = null;

export function holdFirstStoreOffer(draft: OfferDraftFields): void {
  firstStoreOffer = { ...draft, mediaRefs: [...draft.mediaRefs], published: false };
}
export function hasFirstStoreOffer(): boolean {
  return firstStoreOffer !== null;
}
export function consumeFirstStoreOffer(): OfferDraftFields | null {
  const draft = firstStoreOffer;
  firstStoreOffer = null;
  return draft ? { ...draft, mediaRefs: [...draft.mediaRefs] } : null;
}

/**
 * A Business trader's Store Vision must retain the Business KS owner scoping.
 * The existing VisionBoardController rechecks this identity; there is no new
 * Store-specific Vision engine or fake personal Vision fallback.
 */
let pendingStoreBusinessVisionOwner: string | null = null;
export function storeBusinessVisionEntry(businessKsNumber:string):void {
  if(!businessKsNumber.trim())throw new Error('A Business KS is required');
  pendingStoreBusinessVisionOwner=businessKsNumber.trim();
}
export function consumeBusinessVisionEntry():string|null {
  const id=pendingStoreBusinessVisionOwner;
  pendingStoreBusinessVisionOwner=null;
  return id;
}

let pendingWorkspaceStoreOffer: { canonicalKsNumber:string; offerId:string } | null = null;
/** One-shot IDs only: the current Store API must re-authorise and re-read. */
export function storeWorkspaceOfferEntry(canonicalKsNumber:string, offerId:string):void {
  if (!canonicalKsNumber.trim() || !offerId.trim()) throw new Error('A Store seller and offer are required');
  pendingWorkspaceStoreOffer={canonicalKsNumber:canonicalKsNumber.trim(),offerId:offerId.trim()};
}
export function consumeWorkspaceStoreOfferEntry(): {canonicalKsNumber:string;offerId:string} | null {
  const value=pendingWorkspaceStoreOffer;
  pendingWorkspaceStoreOffer=null;
  return value;
}

/** Discard identity-scoped, tab-memory hints before a replacement session is rendered. */
export function clearPrivateWorkspaceEntries(): void {
  if ((pendingView === 'agreement-detail' && pendingAgreementId) ||
      (pendingView === 'vision-board' && pendingDreamId) ||
      (pendingView === 'community' && (pendingCircleId || pendingCommunityObjectId))) pendingView = null;
  pendingAgreementId = null;
  pendingDreamId = null;
  pendingCircleId = null;
  pendingCommunityObjectId = null;
  pendingLivingWorkspaceConversation = null;
  pendingKs001ConversationReturn = null;
  workspaceMoneyReturn = null;
  pendingStoreBusinessVisionOwner = null;
  pendingWorkspaceStoreOffer = null;
}
