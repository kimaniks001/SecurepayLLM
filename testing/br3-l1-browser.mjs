/**
 * Exercises compiled Workspace UI using local browser state and optional, anonymous Store GET fixtures.
 * Run with BR3_WORKSPACE_URL, BR3_STORE_URL, BR3_EVIDENCE_DIR, CHROMIUM and
 * PLAYWRIGHT_MODULE as needed. This script refuses non-loopback origins.
 */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

function loopback(value) {
  const url = new URL(value);
  assert.equal(url.protocol, 'http:');
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.pathname, '/');
  assert.equal(url.username + url.password + url.search + url.hash, '');
  return url.origin;
}

const workspace = loopback(process.env.BR3_WORKSPACE_URL ?? 'http://127.0.0.1:41867');
const store = loopback(process.env.BR3_STORE_URL ?? 'http://127.0.0.1:41868');
const evidence = process.env.BR3_EVIDENCE_DIR ?? '/tmp/br3-l1-browser';
const moduleName = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(moduleName ? pathToFileURL(moduleName).href : 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const viewports = [[320, 568], [390, 844], [768, 1000], [1440, 1000]];
const results = [];
const entry = '/#/preview/living-workspace/';
const syntheticDraft = 'Fictional L1 review: plan Saturday garden maintenance.';
const notice = 'Browsing or saving an offer does not create an order, Agreement or payment.';
const title = 'Fictional L1 review: garden maintenance';
const offer = {
  id: 'l1-offer', kind: 'SERVICE', title, description: 'Synthetic offer for browser verification.',
  priceMinor: 250000, currency: 'KES', quantityAvailable: null, availabilityState: 'AVAILABLE',
  availabilityConfirmedAt: null, mediaRefs: [], updatedAt: '2026-12-01T00:00:00Z',
};
const seller = {
  canonicalKsNumber: 'KS-900', displayName: 'Fictional L1 Garden Care', identityType: 'BUSINESS', status: 'ACTIVE',
  profile: { tagline: 'Fictional browser fixture', about: null, locationLabel: 'Nairobi', heroHeadline: null,
    storefrontPreset: 'SIGNATURE', storefrontTheme: 'FOREST', updatedAt: offer.updatedAt },
};

function fixture(url) {
  const base = '/api/v1/stores';
  if (url.pathname === base + '/search') {
    const category = url.searchParams.get('category');
    const kind = url.searchParams.get('kind');
    return (!category || category.toLowerCase().includes('garden')) && (!kind || kind === 'SERVICE')
      ? [{ canonicalKsNumber: seller.canonicalKsNumber, displayName: seller.displayName, locationLabel: 'Nairobi', offer }]
      : [];
  }
  if (url.pathname === base + '/' + seller.canonicalKsNumber) return { ...seller, offers: [offer] };
  if (url.pathname === base + '/' + seller.canonicalKsNumber + '/offers/' + offer.id) return { ...seller, offer };
}

async function withPage(origin, width, height, kind, exercise) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: width < 768, serviceWorkers: 'block',
  });
  const record = { kind, width, height, reads: [], blocked: [], pageErrors: [] };
  results.push(record);
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin && request.method() === 'GET' && !request.headers().authorization) {
      if (!url.pathname.startsWith('/api/')) return route.continue();
      if (kind === 'store') {
        const response = fixture(url);
        if (response !== undefined) {
          record.reads.push(url.pathname + url.search);
          return route.fulfill({ json: response });
        }
      }
    }
    record.blocked.push(request.method() + ' ' + url.origin + url.pathname);
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', error => record.pageErrors.push(error.message));
  try {
    const screenshot = name => page.screenshot({
      path: join(evidence, 'screenshots', kind + '-' + width + 'x' + height + '-' + name + '.png'),
      animations: 'disabled',
    });
    await exercise(page, record, screenshot);
    assert.deepEqual(record.pageErrors, []);
    const disallowed = record.blocked.filter(request =>
      request !== 'GET ' + origin + '/api/v1/stores/' + seller.canonicalKsNumber + '/digital-address',
    );
    assert.deepEqual(disallowed, []);
    record.status = 'PASS';
  } catch (error) {
    record.error = error.message;
    record.status = 'FAIL';
    await page.screenshot({ path: join(evidence, 'screenshots', kind + '-' + width + 'x' + height + '-failed.png') });
  } finally {
    await context.close();
  }
}

const activeInside = dialog => dialog.evaluate(element => element.contains(document.activeElement));
const focused = locator => locator.evaluate(element => element === document.activeElement);

async function geometry(composer) {
  return composer.evaluate(element => {
    const rect = node => {
      if (!node || !node.getClientRects().length) return null;
      const { x, y, width, height, bottom, right } = node.getBoundingClientRect();
      return { x, y, width, height, bottom, right };
    };
    return {
      input: rect(element),
      form: rect(element.closest('form')),
      legal: rect(document.querySelector('[data-preview-truth]')),
      panels: rect(document.querySelector('[aria-label="Mobile workspace panels"]')),
      viewport: { width: window.visualViewport.width, height: window.visualViewport.height },
      pageScroll: window.scrollY,
      workspaceScroll: document.querySelector('main[data-sp-area]').scrollTop,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
}

function visibleComposer(measurement, { initial = true } = {}) {
  const { input, form, legal, panels, viewport, pageScroll, workspaceScroll, horizontalOverflow } = measurement;
  assert(input.y >= 0 && form.bottom <= viewport.height + 1, JSON.stringify(measurement));
  assert(input.x >= 0 && input.right <= viewport.width + 1);
  if (legal) assert(legal.bottom <= form.y + 1);
  if (panels) assert(form.bottom <= panels.y + 1);
  assert.equal(horizontalOverflow, false);
  if (initial) assert.deepEqual([pageScroll, workspaceScroll], [0, 0]);
}

async function exerciseWorkspace(page, record, screenshot) {
  await page.goto(workspace + entry + 'work');
  await page.evaluate(() => document.fonts.ready);
  const composer = page.getByRole('textbox', { name: 'Preview a message to KS001' });
  await composer.waitFor();
  record.initial = await geometry(composer);
  visibleComposer(record.initial);
  await screenshot('arrival');

  const header = page.locator('main > header');
  const signIn = header.getByRole('button', { name: 'Sign in', exact: true });
  const getNumber = header.getByRole('button', { name: 'Get KS Number', exact: true });
  const dialog = page.getByRole('dialog');
  const close = dialog.getByRole('button', { name: 'Close identity step and return to Workspace' });
  const back = dialog.getByRole('button', { name: 'Back to my work' });
  await composer.fill(syntheticDraft);
  await signIn.focus();
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  assert(await activeInside(dialog));
  await page.keyboard.press('Tab');
  assert(await focused(close));
  await page.keyboard.press('Shift+Tab');
  assert(await focused(back));
  await page.keyboard.press('Tab');
  assert(await focused(close));
  await screenshot('sign-in');
  const process = dialog.getByRole('button', { name: 'See the KS Number process' });
  await process.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Get your KS Number' }).waitFor();
  assert(await activeInside(dialog));
  assert.equal(await dialog.locator('input').count(), 0);
  await screenshot('signup-hold');
  const returnToSignIn = dialog.getByRole('button', { name: 'Return to sign in' });
  await returnToSignIn.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'SecurePay identity unavailable' }).waitFor();
  assert(await activeInside(dialog));
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert(await focused(signIn));
  assert.equal(await composer.inputValue(), syntheticDraft);
  await getNumber.click();
  await page.getByRole('dialog', { name: 'Get your KS Number' }).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert(await focused(getNumber));
  assert.equal(await composer.inputValue(), syntheticDraft);
  record.identity = 'Focus entered and cycled both ways, stayed inside across both stages, returned to both launchers and preserved draft';

  if (record.width < 768) {
    await composer.focus();
    await page.setViewportSize({ width: record.width, height: 390 });
    await composer.evaluate(element => element.scrollIntoView({ block: 'nearest' }));
    record.keyboardSizedViewport = await geometry(composer);
    visibleComposer(record.keyboardSizedViewport, { initial: false });
    assert(await focused(composer));
    await screenshot('keyboard-sized');
    await page.setViewportSize({ width: record.width, height: record.height });
  }

  await composer.press('Enter');
  await page.locator('[aria-label="KS001 conversation"]').getByText(syntheticDraft, { exact: true }).waitFor();
  if (record.width < 768) await page.getByRole('navigation', { name: 'Mobile workspace panels' })
    .getByRole('button', { name: 'Agreement', exact: true }).click();
  const board = page.locator('[aria-label="Living result"]');
  await board.getByText(syntheticDraft, { exact: true }).waitFor();
  await board.getByRole('button', { name: 'Edit preview note 1' }).click();
  await board.getByRole('textbox', { name: 'Edit local preview note' }).fill(syntheticDraft + ' Start at 9.');
  await board.locator('button[type=submit]').click();
  await board.getByText(syntheticDraft + ' Start at 9.', { exact: true }).waitFor();
  await screenshot('board');
  const areaNavigation = page.getByRole('navigation', { name: 'Workspace experience' });
  for (const [label, area] of [['Vision', 'vision'], ['Circle', 'circle'], ['Community', 'community'], ['My Work', 'work']]) {
    await areaNavigation.getByRole('button', { name: label, exact: true }).click();
    await page.locator('main[data-sp-area="' + area + '"]').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  if (record.width < 768) {
    const panels = page.getByRole('navigation', { name: 'Mobile workspace panels' });
    await panels.getByRole('button', { name: 'Chat', exact: true }).click();
    await panels.getByRole('button', { name: 'Tools', exact: true }).click();
  } else if (record.width >= 1280) {
    await page.getByRole('navigation', { name: 'Workspace tool rail' })
      .getByRole('button', { name: 'Expand tool shelf' }).click();
  } else {
    await page.getByRole('button', { name: 'Add a tool or source' }).click();
  }
  const shelf = page.getByRole('dialog', { name: 'Choose a tool' });
  await shelf.waitFor();
  await shelf.getByRole('button', { name: /^Documents/ }).click();
  await page.getByRole('dialog', { name: 'Documents tool' }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Documents tool' }).waitFor({ state: 'hidden' });
  record.navigation = 'All four areas and Tool Shelf opened. Document picker returned on Escape.';
}

async function exerciseStore(page, record, screenshot) {
  await page.goto(store + '/#/store');
  await page.getByRole('heading', { name: 'What are you looking for?' }).waitFor();
  const search = page.getByRole('searchbox', { name: 'Search Digital Stores' });
  const actions = page.getByRole('group', { name: 'Store modes' });
  await actions.getByRole('button', { name: /Find Find goods and services/ }).click();
  assert(await focused(search));
  assert.notEqual(await actions.getByRole('button', { name: /My Store/ }).count(), 0);
  assert(await page.getByText(notice, { exact: false }).isVisible());
  await screenshot('discovery');

  const read = page.waitForResponse(response => new URL(response.url()).searchParams.get('category') === 'garden');
  await search.fill('garden');
  await read;
  await page.waitForLoadState('networkidle');
  const toggle = page.getByRole('button', { name: 'Quick look at ' + title }).and(page.locator('[aria-expanded]'));
  await toggle.click();
  const inline = page.locator('[data-shop-hover-preview]');
  const primary = page.locator('[data-store-item-primary-actions]').first();
  assert(await inline.isVisible());
  assert(await primary.getByRole('button', { name: 'Save ' + title + ' for later' }).isVisible());
  assert(await primary.getByRole('button', { name: 'Ask KS001 about ' + title }).isVisible());
  const [inlineBox, primaryBox] = await Promise.all([inline.boundingBox(), primary.boundingBox()]);
  assert(inlineBox.y >= primaryBox.y + primaryBox.height);
  await page.getByRole('button', { name: 'Quick preview of ' + title }).click();
  const preview = page.locator('[data-store-offer-preview]');
  await preview.waitFor();
  assert(await preview.getByRole('heading', { name: title }).isVisible());
  assert(await preview.getByRole('button', { name: 'See full offer' }).isVisible());
  assert(await preview.getByText(/Viewing or selecting an offer creates no obligation/).isVisible());
  await screenshot('quick-preview');

  const count = record.reads.length;
  await preview.getByRole('button', { name: 'Save ' + title + ' for later' }).click();
  await page.waitForLoadState('networkidle');
  assert.equal(record.reads.length, count);
  assert(await preview.isVisible());
  await screenshot('saved-for-later');
  await preview.getByRole('button', { name: 'Open Store', exact: true }).click();
  await page.getByRole('heading', { name: seller.displayName, exact: true }).waitFor();
  await screenshot('trader');

  await page.goto('about:blank');
  await page.goto(store + '/#/store');
  await page.getByRole('group', { name: 'Store modes' }).getByRole('button', { name: /My Store/ }).click();
  await page.getByRole('heading', { name: 'Sign in to review this' }).waitFor();
  await screenshot('my-store-identity-gate');
}

await mkdir(join(evidence, 'screenshots'), { recursive: true });
try {
  await Promise.all(viewports.map(([width, height]) => withPage(workspace, width, height, 'workspace', exerciseWorkspace)));
  await Promise.all(viewports.filter(([width]) => [390, 1440].includes(width))
    .map(([width, height]) => withPage(store, width, height, 'store', exerciseStore)));
} finally {
  await browser.close();
  await writeFile(join(evidence, 'browser-results.json'), JSON.stringify(results, null, 2));
}
console.log(JSON.stringify(results.map(({ kind, width, height, status, error }) => ({ kind, width, height, status, error })), null, 2));
if (results.some(result => result.status !== 'PASS')) process.exitCode = 1;
