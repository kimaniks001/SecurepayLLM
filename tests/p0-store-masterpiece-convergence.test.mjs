import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const living = source('src/features/living-workspace/Phase1LivingWorkspacePreview.tsx');
const store = source('src/features/store/StoreExperience.tsx');
const home = source('src/components/StoreHome.tsx');
const runtime = source('src/RuntimeApp.tsx');
const agent = source('src/features/agent/AgentExperience.tsx');
const intent = source('src/features/experience/entryIntent.ts');
const review = source('src/features/store/StoreMasterpieceLayoutReview.tsx');
const shortLinks = source('src/features/store/SharedShortLinkResolver.tsx');
const storeRoutes = source('src/features/store/route.ts');
const storeSetup = source('src/features/store/DigitalStoreSetup.tsx');
const storeHome = source('src/components/StoreHome.tsx');

test('P0: Store Agreements opens existing real participant-scoped Agreement hub, not a dummy panel', () => {
  assert.match(living, /data-store-canonical-agreements/);
  assert.match(living, /setShowAgreementHub\(true\)/);
  assert.match(living, /showEstablishedAgreements=\{true\}/);
  assert.match(living, /Back to SecurePay Check/);
});

test('P0: authenticated Store is mounted inside the ONE actual Living Workspace shell', () => {
  assert.match(living, /data-workspace-frozen-layout/);
  assert.match(living, /data-masterpiece-digital-store/);
  assert.match(living, /<StoreExperience \{\.\.\.storeIntegration\} embedded/);
  assert.match(living, /<LiveKs001Session controller=\{liveController!\}/);
  assert.match(living, /<LiveWorkResultPanel/);
  assert.match(living, /aria-label="Workspace tool rail"/);
  assert.match(living, /storeEverOpened/);
  assert.match(living, /aria-hidden=\{!storeOpen\}/);
});

test('P0: preview Store has an explicit route, reused Store component, labelled examples and NO fake backend', () => {
  assert.match(runtime, /(?:work\|vision\|circle\|community\|store)/);
  assert.match(runtime, /VITE_SECUREPAY_STORE_REVIEW === 'true'/);
  assert.match(runtime, /workspaceReviewPage\(window\.location\.hostname, window\.location\.hash/);
  assert.match(living, /const storeReviewRoute = Boolean\(storeReview\)/);
  assert.doesNotMatch(living, /from ['"][^'"]*storeData/);
  assert.match(living, /<StoreMasterpieceLayoutReview/);
  assert.match(living, /storeReview && StoreMasterpieceLayoutReview/);
  assert.match(living, /reviewCatalogue=\{storeReview\?\.catalogue\}/);
  assert.match(review, /<StoreHome/);
  assert.match(review, /embedded/);
  assert.match(review, /data-p0-layout-review-only/);
  assert.match(review, /Not live trader listings/);
  assert.match(review, /No real Store created, no offer published/);
  assert.doesNotMatch(review, /createStoreGateway|fetch\(|createOffer\(/);
});

test('P0: isolated staging loads the masterpiece, never accidentally replaces production homepage', () => {
  assert.match(runtime, /isIsolatedStaging/);
  assert.match(runtime, /(?:staging\|sandbox\|qa\|test)/);
  assert.match(runtime, /isCandidateWorkspaceEntry/);
  assert.match(runtime, /isAuthenticatedStoreWorkspaceEntry/);
  assert.ok(runtime.includes('enquiry'));
});

test('P0: canonical public Store links cannot steal legacy SecureLinks', () => {
  assert.match(storeRoutes, /parseLegacySharedShortLink/);
  assert.match(storeRoutes, /(?:shop\|s)/);
  assert.ok(storeSetup.includes("'#/shop/'"));
  assert.ok(store.includes("'#/shop/'"));
  assert.match(runtime, /SharedShortLinkResolver/);
  assert.match(shortLinks, /Promise\.allSettled/);
  assert.match(shortLinks, /store\.publicDigitalAddress\(slug\)/);
  assert.match(shortLinks, /agreement\.viewSecureLink\(slug\)/);
  assert.match(shortLinks, /setResolution\('both'\)/);
  assert.match(shortLinks, /setResolution\('uncertain'\)/);
  assert.match(shortLinks, /choose\('securelink'\)/);
});

test('P0: search exposes only real published Store identities; no dead seller button', () => {
  assert.match(store, /onOpenStore=\{id => \{ void controller\.openStore\(id\); \}\}/);
  assert.match(store, /storeLinks=\{state\.search\.status === 'ready'/);
  assert.match(storeHome, /Stores with published offers/);
  assert.match(storeHome, /onOpenStore\(seller\.ksNumber\)/);
});

test('P0: Store opens as a left tool, only deliberate View uses the existing middle shell', () => {
  const start = living.indexOf('function openTool(');
  const end = living.indexOf('function startPhase4Journey(',start);
  assert.ok(start > 0 && end > start);
  const openAction=living.slice(start,end);
  assert.match(openAction,/setActiveTool\(name\); setToolSelected\(true\); setToolsOpen\(true\)/);
  assert.doesNotMatch(openAction,/setStoreOpen\(true\)/);
  assert.doesNotMatch(openAction,/window\.location\.(?:hash|assign|replace)/);
  assert.match(living,/const expandCompactStore=/);
  assert.match(living,/setStoreNavigation\(\{\.\.\.target,requestId:storeNavigationSequence.current\}\)/);
  assert.match(living,/data-store-ks001-original-conversation/);
  assert.match(living,/data-store-expanded-middle/);
  assert.match(living,/closeEmbeddedStore\('chat'\)/);
});

test('P0: Store uses its existing full-feature controllers but no duplicate NavBar', () => {
  assert.match(store, /createStoreController\(gateway, trustedMediaOrigin\)/);
  assert.match(store, /if \(embedded\) \{/);
  assert.match(store, /data-store-embedded-body/);
  assert.match(store, /!embedded && <NavBar/);
  assert.match(store, /<StoreManagementHome/);
  assert.match(store, /<DigitalStoreSetup/);
  assert.match(store, /<StoreEnquiryInbox/);
  assert.match(store, /<StoreConnectionsHome/);
  assert.match(store, /<StoreCustomerConnections/);
  assert.match(store, /<OfferBuilderView/);
  assert.match(store, /<StoreProfileView/);
  assert.match(store, /<OfferToTradeHandoff/);
  assert.match(home, /embedded = false/);
  assert.match(home, /Good things\. Good people\. Clear agreements/);
});

test('P0: canonical Store-to-KS001 source, new work and Agreement remain authoritative', () => {
  assert.match(living, /await beginNewWork\(workServices\(\)\)/);
  assert.match(living, /await liveController\.useOffer\(fact\)/);
  assert.match(living, /verified\.source\.sourceId!==fact\.sourceId/);
  assert.match(living, /verified\.enquiryContext\?\.enquiryId!==fact\.enquiryId/);
  assert.match(living, /readDraft\(current\.conversationId\?\?undefined\)/);
  assert.match(living, /writeDraft\(id,text\)/);
  assert.match(living, /LiveWorkResultPanel/);
  assert.match(living, /enquiryContext=\{liveState\?\.enquiryContext\?\?null\}/);
  assert.match(living, /returnToSavedWork\(workServices\(\),conversationId\)/);
});

test('P0: public Store links and direct branded shops remain separate from private KS001', () => {
  assert.match(runtime, /isAuthenticatedStoreWorkspaceEntry/);
  assert.match(runtime, /status === 'signed-in'/);
  assert.match(runtime, /onPreviewHost/);
  assert.match(runtime, /identityStagingReady/);
  assert.match(runtime, /storeIntegration=\{!onPreviewHost \|\| identityStagingReady \? workspace\.storeIntegration : undefined\}/);
  assert.match(runtime, /<AgentExperience/);
  assert.match(store, /parseDigitalStoreAddressRoute/);
  assert.match(store, /publicDigitalAddress\(slug\)/);
  assert.match(store, /publicDigitalAddressForKs\(selectedSellerKs\)/);
});

test('P0: previously approved other-area source offers and Business KS are not lost', () => {
  assert.match(agent, /enterWorkspaceStoreOffer/);
  assert.match(agent, /storeWorkspaceOfferEntry\(canonicalKsNumber,offerId\)/);
  assert.match(intent, /consumeWorkspaceStoreOfferEntry/);
  assert.match(living, /initialOfferRoute=\{initialEmbeddedStoreOffer\}/);
  assert.match(store, /consumeFirstStoreOffer/);
  assert.match(intent, /consumeBusinessVisionEntry/);
  assert.match(agent, /visionBoardController\.loadForOwner\(externalBusinessVisionOwner\)/);
});

test('P0: refreshing an access token cannot erase a buyer\'s unfinished Store enquiry', () => {
  assert.match(store, /useSyncExternalStore\(session\.subscribe, session\.getScope, session\.getScope\)/);
  assert.doesNotMatch(store, /previousStoreSession\.current !== sessionEpoch/);
  assert.match(store, /boundary\.scope !== scope/);
  assert.match(store, /key:boundary\.key \+ \(boundary\.status === 'signed-in' \? 1 : 0\)/);
  assert.match(store, /sessionEpoch=\{privateStoreSessionEpoch\}/);
  assert.doesNotMatch(store, /sessionEpoch=\{sessionEpoch\}/);
});

test('P0: Day 4 New Work, Saved Work and mobile navigation are preserved', () => {
  assert.match(living, /data-day4-new-work/);
  assert.match(living, /data-day4-saved-work/);
  assert.match(living, /data-day4-mobile-agreement/);
  assert.match(living, /navigationLocked=\{workActionBusy\}/);
  assert.match(living, /openingComposerText/);
  assert.match(living, /beginNewWork\(workServices\(\)\)/);
  assert.match(living, /returnToSavedWork\(workServices\(\),conversationId\)/);
});

test('P0: modified TS/TSX modules must parse, complete typecheck/build still required', () => {
  const paths = [
    'src/RuntimeApp.tsx',
    'src/features/agent/AgentExperience.tsx',
    'src/features/experience/entryIntent.ts',
    'src/features/living-workspace/Phase1LivingWorkspacePreview.tsx',
    'src/features/store/StoreExperience.tsx',
    'src/components/StoreHome.tsx',
    'src/features/store/SharedShortLinkResolver.tsx',
    'src/features/store/route.ts',
    'src/features/store/DigitalStoreSetup.tsx',
    'src/features/store/StoreMasterpieceLayoutReview.tsx',
  ];
  for (const path of paths) {
    const result = ts.transpileModule(source(path), {
      fileName:path, reportDiagnostics:true,
      compilerOptions:{ target:ts.ScriptTarget.ES2022,
        jsx:ts.JsxEmit.ReactJSX, module:ts.ModuleKind.ESNext },
    });
    const errors=(result.diagnostics??[]).filter(x=>x.category===ts.DiagnosticCategory.Error);
    assert.equal(errors.length,0,path+': '+errors.map(x=>ts.flattenDiagnosticMessageText(x.messageText,' ')).join(' | '));
  }
});

const ownerOriginSource = source('src/features/experience/ownerTestingOrigin.ts');
const ownerOrigin = await import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(ownerOriginSource, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText).toString('base64'));
test('P0: temporary owner staging requires explicit HTTPS same-origin configuration and cannot enable production', () => {
  const origin = 'https://owner-test.trycloudflare.com';
  assert.equal(ownerOrigin.isOwnerTestingOrigin(origin, origin, origin), true);
  for (const [api, page, approved] of [
    [origin, origin, undefined], ['https://securepay.ke', origin, origin],
    ['https://securepay.ke', 'https://securepay.ke', 'https://securepay.ke'],
    [origin, 'https://preview.vercel.app', origin],
    ['http://owner-test.trycloudflare.com', origin, origin],
    [origin + '/api', origin, origin], [origin, origin, origin + '?enabled=true'],
    ['https://owner-test.trycloudflare.com.evil.invalid', origin, origin],
  ]) assert.equal(ownerOrigin.isOwnerTestingOrigin(api, page, approved), false);
  assert.equal(ownerOrigin.isOwnerTestingWorkspaceEntry(''), true);
  assert.equal(ownerOrigin.isOwnerTestingWorkspaceEntry('#/sign-in'), true);
  for (const hash of ['#/shop/trader-store', '#/s/existing-link', '#/invitation/token', '#/money'])
    assert.equal(ownerOrigin.isOwnerTestingWorkspaceEntry(hash), false);
});
