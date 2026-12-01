import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';

const moduleSource = await build({
  stdin: {
    contents: `
      export {createStoreController} from './src/features/store/controller';
      export {createAgentController} from './src/features/agent/controller';
      export {collectOffer} from './src/features/store/shopSelection.mjs';
      export {workspaceReviewPage} from './src/features/living-workspace/reviewRoute';
      export {retireRehearsalStorage} from './src/features/living-workspace/retireRehearsalStorage';
    `,
    resolveDir: process.cwd(),
  },
  bundle:true, write:false, format:'esm', platform:'node',
});
const {createStoreController,createAgentController,collectOffer,workspaceReviewPage,retireRehearsalStorage} =
  await import('data:text/javascript;base64,'+Buffer.from(moduleSource.outputFiles[0].text).toString('base64'));

const testGraph = review => build({
  entryPoints:['src/RuntimeApp.tsx'], bundle:true, write:false, format:'esm', splitting:true,
  outdir:'dist-graph', external:['react','react-dom'], metafile:true, loader:{'.png':'dataurl'},
  define:{
    'import.meta.env.DEV':'false', 'import.meta.env.PROD':'true',
    'import.meta.env.VITE_SECUREPAY_MODE':'"real"',
    'import.meta.env.VITE_SECUREPAY_STORE_REVIEW':review ? '"true"' : 'undefined',
  },
});
const fixturePaths = /(?:storeData\.ts|StoreReviewEntry\.tsx|StoreDemoExperience\.tsx|StoreMasterpieceLayoutReview\.tsx|HumanJourneysExperience\.tsx)$/;
test('canonical Store bundle has no executable fixture sources and the opt-in review is a separate chunk', async () => {
  const [{metafile:live}, {metafile:review}] = await Promise.all([testGraph(false),testGraph(true)]);
  assert.deepEqual(Object.keys(live.inputs).filter(path=>fixturePaths.test(path)),[]);
  assert.ok(live.inputs['src/features/store/controller.ts']);
  assert.ok(live.inputs['src/api/securepay/store/index.ts']);
  assert.ok(review.inputs['src/storeData.ts']);
  assert.ok(review.inputs['src/features/living-workspace/StoreDemoExperience.tsx']);
  const initial = Object.entries(review.outputs).find(([,output])=>output.entryPoint==='src/RuntimeApp.tsx');
  assert.ok(initial);
  const queue=[initial[0]];
  const visited=new Set();
  while(queue.length) {
    const path=queue.pop();
    if(visited.has(path)) continue;
    visited.add(path);
    const output=review.outputs[path];
    assert.deepEqual(Object.keys(output.inputs).filter(source=>fixturePaths.test(source)),[]);
    queue.push(...output.imports.filter(entry=>!entry.external && entry.kind!=='dynamic-import').map(entry=>entry.path));
  }
  assert.ok(initial[1].imports.some(entry=>entry.kind==='dynamic-import'&&/StoreReviewEntry/.test(entry.path)));
});

test('review entitlement requires the isolated host or disconnected loopback and an exact dedicated hash', () => {
  const store='#/preview/living-workspace/store';
  const rehearsal='#/preview/living-workspace/human-journeys';
  for (const host of ['securepay.ke','beta.securepay.ke','example.com','fake.vercel.app.invalid','vercel.app']) {
    assert.equal(workspaceReviewPage(host,store,true),null);
    assert.equal(workspaceReviewPage(host,rehearsal,true),null);
  }
  assert.equal(workspaceReviewPage('review-only.vercel.app',store,false),'store');
  assert.equal(workspaceReviewPage('review-only.vercel.app',rehearsal,false),'human-journeys');
  assert.equal(workspaceReviewPage('127.0.0.1',rehearsal,true),'human-journeys');
  assert.equal(workspaceReviewPage('127.0.0.1',rehearsal,false),null);
  for (const hash of ['#/store', '#/store/open', '#/preview/living-workspace/work',store+'?mode=live',rehearsal+'/extra']) {
    assert.equal(workspaceReviewPage('review-only.vercel.app',hash,false),null);
  }
});

const merchant='KS-TEST-ONE';
const secondMerchant='KS-TEST-TWO';
const offer=(id='one',availabilityState='AVAILABLE')=>({
  id,kind:'PRODUCT',title:'Synthetic listed item '+id, description:'Synthetic approved test data',
  priceMinor:125000,currency:'KES',quantityAvailable:25,availabilityState,mediaRefs:[],updatedAt:'2026-11-30T00:00:00Z',
});
const detail=(seller=merchant,id='one',availability)=>({
  canonicalKsNumber:seller,displayName:'Synthetic fixture trader',identityType:'BUSINESS',status:'ACTIVE',
  profile:{locationLabel:'Synthetic location'},offer:offer(id,availability),
});

test('canonical search returns only the supplied published results; empty or failed reads produce no fallback', async () => {
  const requests=[];
  let error=false;
  let items=[{canonicalKsNumber:merchant,displayName:'Synthetic fixture trader',locationLabel:'Synthetic location',offer:offer()}];
  const store=createStoreController({search:async input=>{
    requests.push(input);
    if(error) throw Error('Synthetic network failure');
    return input.kind==='PRODUCT' ? items : [];
  }});
  store.setQuery('  controlled material ');
  await store.submitSearch();
  assert.equal(requests.length,6);
  assert.deepEqual(requests.filter(input=>input.kind==='PRODUCT'),[
    {kind:'PRODUCT',category:'controlled material',limit:10},
    {kind:'PRODUCT',location:'controlled material',limit:10},
  ]);
  assert.deepEqual(store.getSnapshot().search.data.map(row=>row.offer.storeId),[merchant]);
  items=[];
  await store.submitSearch();
  assert.deepEqual(store.getSnapshot().search.data,[]);
  error=true;
  await store.submitSearch();
  assert.equal(store.getSnapshot().search.status,'error');
  assert.equal(store.getSnapshot().search.data,undefined);
});

test('preview and local collection create no obligation; exact Use this only opens a review', async () => {
  const calls=[];
  const store=createStoreController(new Proxy({offer:async (seller,id)=>{calls.push([seller,id]);return detail(seller,id);}},{
    get(target,key) {
      assert.ok(key in target,'Unexpected gateway operation '+String(key));
      return target[key];
    },
  }));
  await store.openOffer(merchant,'one');
  assert.equal(store.getSnapshot().view,'offer');
  const record=store.getSnapshot().selectedOffer.data.offer;
  const selected=collectOffer([],record,'agreement');
  assert.equal(selected[0].sellerKsNumber,merchant);
  assert.equal(selected[0].demo,false);
  assert.equal(store.getSnapshot().view,'offer');
  store.useThis();
  assert.equal(store.getSnapshot().view,'toAgreement');
  assert.deepEqual(calls,[[merchant,'one']]);
});

test('wrong seller, wrong offer, unavailability and stale detail cannot open Trade Taking Shape', async () => {
  for (const [response,status] of [[detail(secondMerchant),'error'],[detail(merchant,'wrong'),'error'],[detail(merchant,'one','UNAVAILABLE'),'ready']]) {
    const store=createStoreController({offer:async()=>response});
    await store.openOffer(merchant,'one');
    store.useThis();
    assert.equal(store.getSnapshot().selectedOffer.status,status);
    assert.equal(store.getSnapshot().view,'offer');
  }
  let finishOld;
  const store=createStoreController({offer:(seller,id)=>id==='one'
    ? new Promise(resolve=>{finishOld=()=>resolve(detail(seller,id));})
    : Promise.resolve(detail(seller,id))});
  const slow=store.openOffer(merchant,'one');
  await store.openOffer(secondMerchant,'two');
  finishOld();
  await slow;
  assert.equal(store.getSnapshot().selectedOffer.data.offer.id,'two');
  store.backToHome();
  store.useThis();
  assert.equal(store.getSnapshot().view,'home');
});

test('KS001 validates the exact canonical selection receipt before accepting any proposed amount', async () => {
  for (const matching of [false,true]) {
    const calls=[];
    const gateway=new Proxy({
      createConversation:async()=>{calls.push('createConversation');return {conversationId:'fixture-conversation'};},
      selectCommercialSource:async (_,body)=>{
        calls.push('selectCommercialSource');
        return {...body,sourceOwnerKsNumber:matching?merchant:secondMerchant};
      },
      submitAmount:async ()=>{calls.push('submitAmount');return {conversationId:'fixture-conversation',version:1,entities:[],relationships:[]};},
      readContext:async ()=>{calls.push('readContext');return {conversationId:'fixture-conversation',version:1,entities:[],relationships:[]};},
    },{
      get(target,key) {return target[key];},
    });
    const ks001=createAgentController(gateway);
    const result=await ks001.useOffer({sourceId:'one',sourceOwnerKsNumber:merchant,sourceDescription:'Synthetic proposal',amount:'1250',currency:'KES'});
    assert.equal(result.status,matching?'selected':'failed');
    assert.equal(ks001.getSnapshot().source?.sourceOwnerKsNumber,matching?merchant:undefined);
    assert.deepEqual(calls,matching
      ? ['createConversation','selectCommercialSource','submitAmount','readContext']
      : ['createConversation','selectCommercialSource']);
  }
});

test('retirement deletes only the known legacy rehearsal key without reading or saving anything', () => {
  const expected='securepay-gate3-human-journeys-preview-v1';
  const removed=[];
  const previous=Object.getOwnPropertyDescriptor(globalThis,'window');
  try {
    Object.defineProperty(globalThis,'window',{configurable:true,value:{sessionStorage:new Proxy({
      removeItem:key=>removed.push(key),
    },{get(target,key){assert.equal(key,'removeItem');return target[key];}})}});
    retireRehearsalStorage();
    assert.deepEqual(removed,[expected]);
  } finally {
    if(previous) Object.defineProperty(globalThis,'window',previous);
    else delete globalThis.window;
  }
});

test('the real Store UI dependency graph ships no checkout, payment or Money gateway', async () => {
  const {metafile} = await build({
    entryPoints:['src/features/store/StoreExperience.tsx'],
    bundle:true, write:false, format:'esm', external:['react','react-dom'],
    metafile:true, loader:{'.png':'dataurl'},
  });
  const sources=Object.keys(metafile.inputs);
  assert.deepEqual(sources.filter(path=>/src\/(?:api|features)\/.*\/(?:money(?:[-/])|payment(?:[-/])|checkout(?:[-/]))/i.test(path)),[]);
  assert.deepEqual(sources.filter(path=>fixturePaths.test(path)),[]);
  assert.ok(sources.some(path=>path.endsWith('OfferToTradeHandoff.tsx')));
});
