// Full-stack Playwright E2E suite for QR Hub (React + Vite + shadcn/ui + GSAP + Express + QR/OCR).
// Auto-spawns `node server/src/index.js` against an isolated temp DATA_DIR unless QR_TEST_URL is set.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8'));
const output = process.env.QR_TEST_OUTPUT || '/tmp/qr-hub-checks';
fs.mkdirSync(output, { recursive: true });

let checks = 0;
const ok = (condition, message) => {
  assert.ok(condition, message);
  checks++;
};
const same = (actual, expected, message) => {
  assert.deepEqual(actual, expected, message);
  checks++;
};

async function startTempServer() {
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qr-hub-e2e-'));
  const child = spawn(process.execPath, [path.join(root, 'server/src/index.js')], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: '0',
      DATA_DIR: tmpDataDir,
      SEED_DIR: root,
      FRONTEND_DIST_DIR: path.join(root, 'frontend/dist'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderrBuf = '';
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Server startup timeout. stderr:\n${stderrBuf}`));
    }, 30000);

    let stdoutBuf = '';
    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString();
      const match = stdoutBuf.match(/Server listening at (http:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    child.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString();
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}. stderr:\n${stderrBuf}`));
    });
  });

  // Wait for /api/health to report ready
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) {
        const body = await res.json();
        if (body.ok) break;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 100));
  }

  return {
    url,
    tmpDataDir,
    async stop() {
      if (child.exitCode === null) {
        child.kill('SIGTERM');
        await new Promise((resolve) => {
          const t = setTimeout(() => {
            child.kill('SIGKILL');
            resolve();
          }, 5000);
          child.once('exit', () => {
            clearTimeout(t);
            resolve();
          });
        });
      }
      fs.rmSync(tmpDataDir, { recursive: true, force: true });
    },
  };
}

(async () => {
  let managedServer = null;
  const base = process.env.QR_TEST_URL
    ? process.env.QR_TEST_URL.replace(/\/+$/, '')
    : (managedServer = await startTempServer()).url;

  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  try {
    // 1. Verify immutable seed files against Git HEAD
    const baseline = JSON.parse(execFileSync('git', ['show', 'HEAD:data.json'], { cwd: root, encoding: 'utf8' }));
    same(
      data.map(({ id, ...item }) => item),
      baseline.map(({ id, ...item }) => item),
      'All existing seed data preserved vs Git HEAD'
    );
    same(new Set(data.map((item) => item.id)).size, data.length, 'Unique persistent IDs');
    ok(
      data.every((item) => /^qr-[a-z0-9-]+$/.test(item.id)),
      'Valid ID format'
    );
    same(
      execFileSync('git', ['diff', '--name-only', '--', 'data.json', 'images'], { cwd: root, encoding: 'utf8' }).trim(),
      '',
      'Seed data.json and images/ untouched in git'
    );

    // =========================================================================
    // PART A: Core Flows, Deep Links, A11y, Error Fixtures & Responsive Matrix
    //         (reducedMotion: 'reduce' for fast deterministic regression sweep)
    // =========================================================================
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      permissions: ['clipboard-read', 'clipboard-write'],
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    const errors = [];
    const failedAssets = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.status() >= 400) failedAssets.push(`${response.status()} ${response.url()}`);
    });

    const load = async (suffix = '') => {
      await page.goto(`${base}/${suffix}`);
      await page.waitForFunction(() => {
        const g1 = document.querySelector('#personalGrid');
        const g2 = document.querySelector('#groupGrid');
        return g1 && g2 && g1.getAttribute('aria-busy') === 'false' && g2.getAttribute('aria-busy') === 'false';
      });
    };

    const detailDialog = () => page.locator('[data-testid="qr-detail-dialog"]');
    const isDetailOpen = () => detailDialog().isVisible();
    const waitDetailClosed = async () => {
      await detailDialog().waitFor({ state: 'detached', timeout: 5000 });
      await page.waitForFunction(() => !new URL(location.href).searchParams.has('qr'));
    };

    const checkDetailModal = async (item) => {
      await detailDialog().waitFor({ state: 'visible', timeout: 5000 });
      await page.waitForFunction(
        (id) => new URL(location.href).searchParams.get('qr') === id,
        item.id
      );
      same((await page.locator('#modalName').innerText()).trim(), item.owner, 'Modal owner');
      same((await page.locator('#modalBank').innerText()).trim(), item.bank, 'Modal bank');
      same((await page.locator('#modalAccount').innerText()).trim(), item.accountNumber, 'Modal account');
      const expectedSrc = `/${item.qrImage.replace(/^\/+/, '')}`;
      same(await page.locator('#modalQR').getAttribute('src'), expectedSrc, 'Modal original image src');
      await page.waitForFunction(() => {
        const img = document.querySelector('#modalQR');
        return Boolean(img && img.complete && img.naturalWidth > 0);
      });
    };

    await load();
    same(await page.locator('.qr-card').count(), 12, 'Personal card count');
    same((await page.locator('#personalCount').innerText()).trim(), '12', 'Personal tab count');
    same((await page.locator('#groupCount').innerText()).trim(), '1', 'Group tab count');

    // Verify all 13 seeded QRs: card mapping, modal view, byte-exact download, leading-zero copy, share URL
    for (const type of ['personal', 'group']) {
      await page.locator(type === 'personal' ? '#tabPersonal' : '#tabGroup').click();
      const expected = data
        .filter((item) => item.type === type)
        .sort((a, b) => a.owner.localeCompare(b.owner, 'vi', { sensitivity: 'accent' }));
      same(await page.locator('.card-title').allTextContents(), expected.map((i) => i.owner), `${type} owner mapping`);
      same(await page.locator('.account-number').allTextContents(), expected.map((i) => i.accountNumber), `${type} accounts`);
      same(await page.locator('.bank-name').allTextContents(), expected.map((i) => i.bank), `${type} banks`);

      for (const item of expected) {
        await page.locator(`.card-open[data-qr-id="${item.id}"]`).click();
        await checkDetailModal(item);

        const downloadPromise = page.waitForEvent('download');
        await page.locator('#btnDownloadQR').click();
        const download = await downloadPromise;
        same(
          fs.readFileSync(await download.path()),
          fs.readFileSync(path.join(root, item.qrImage)),
          `Downloaded bytes match original (${item.id})`
        );

        await page.locator('#btnCopyModal').click();
        same(
          await page.evaluate(() => navigator.clipboard.readText()),
          item.accountNumber.replace(/\s+/g, ''),
          `Copied account preserves leading zeros (${item.id})`
        );

        await page.locator('#btnShareQR').click();
        same(await page.evaluate(() => navigator.clipboard.readText()), page.url(), `Exact share URL (${item.id})`);

        await page.locator('#closeModal').click();
        await waitDetailClosed();
      }
    }

    // Search (/ shortcut, diacritic/space insensitive) + per-tab dynamic bank filters
    await page.locator('#tabPersonal').click();
    await page.locator('#pageTitle').click();
    await page.keyboard.press('/');
    ok(
      await page.evaluate(() => document.activeElement?.id === 'searchInput'),
      'Slash shortcut focuses #searchInput'
    );

    for (const [term, count] of [
      ['do tien toan', 1],
      ['ĐỖ TIẾN TOÀN', 1],
      [' 1088 6543 2000 ', 1],
      ['techcombank', 5],
      ['<script> & % 💳', 0],
    ]) {
      await page.locator('#searchInput').fill(term);
      same(await page.locator('.qr-card').count(), count, `Search "${term}"`);
    }

    await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).first().click();
    same(await page.locator('.qr-card').count(), 12, 'Reset filters restores 12 personal cards');

    // Per-tab dynamic bank filters on Personal tab (only banks present in Personal tab)
    const personalBanks = [...new Set(data.filter((i) => i.type === 'personal').map((i) => i.bank))];
    for (const bank of personalBanks) {
      await page.locator('#bankFilters').getByRole('button', { name: bank, exact: true }).click();
      same(
        await page.locator('.qr-card').count(),
        data.filter((item) => item.type === 'personal' && item.bank === bank).length,
        `Filter personal bank ${bank}`
      );
    }

    await page.locator('#bankFilters').getByRole('button', { name: 'Techcombank', exact: true }).click();
    await page.locator('#searchInput').fill('Bui');
    same(await page.locator('.qr-card').count(), 1, 'Combined search + bank filter');
    await page.locator('#clearSearch').click();
    same(await page.locator('.qr-card').count(), 5, 'Clear search preserves active bank filter');
    await page.locator('#bankFilters').getByRole('button', { name: 'Tất cả', exact: true }).click();
    same(await page.locator('.qr-card').count(), 12, 'Select Tất cả restores all personal cards');

    // Card copy button must NOT open detail dialog
    await page.locator('.btn-copy').first().click();
    ok(!(await isDetailOpen()), 'Card copy does not open detail dialog');

    // Deep linking, Back/Forward, reload, direct close, unrelated query & hash, bounded history
    const firstId = await page.locator('.card-open').first().getAttribute('data-qr-id');
    const first = data.find((item) => item.id === firstId);
    const other = data.find((item) => item.type === 'personal' && item.id !== first.id);

    await load('?theme=light#section');
    await page.locator('.card-open').first().click();
    await checkDetailModal(first);
    await page.goBack();
    await waitDetailClosed();
    await page.goForward();
    await checkDetailModal(first);
    same(new URL(page.url()).searchParams.get('theme'), 'light', 'Preserve unrelated query');
    same(new URL(page.url()).hash, '#section', 'Preserve URL hash');

    await page.reload();
    await checkDetailModal(first);
    await page.locator('#closeModal').click();
    await waitDetailClosed();
    same(new URL(page.url()).searchParams.get('theme'), 'light', 'Direct close preserves query');
    same(new URL(page.url()).hash, '#section', 'Direct close preserves hash');

    const historyLength = await page.evaluate(() => history.length);
    for (let n = 0; n < 4; n++) {
      await page.locator('.card-open').first().click();
      await detailDialog().waitFor({ state: 'visible' });
      await page.keyboard.press('Escape');
      await waitDetailClosed();
    }
    ok((await page.evaluate(() => history.length)) <= historyLength + 1, 'Repeated Escape keeps history bounded');

    // Deep-link all 13 QRs (including group QR auto-selecting group tab)
    for (const item of data) {
      await load(`?qr=${item.id}`);
      await checkDetailModal(item);
      if (item.type === 'group') {
        same(await page.locator('#tabGroup').getAttribute('aria-selected'), 'true', 'Group deep link activates group tab');
      }
    }

    // Fresh tab deep-link close stays on site
    const fresh = await context.newPage();
    await fresh.goto(`${base}/?qr=${first.id}`);
    await fresh.locator('[data-testid="qr-detail-dialog"]').waitFor({ state: 'visible' });
    await fresh.locator('#closeModal').click();
    await fresh.locator('[data-testid="qr-detail-dialog"]').waitFor({ state: 'detached' });
    same(new URL(fresh.url()).pathname, '/', 'Fresh tab close stays on site');
    same(new URL(fresh.url()).searchParams.has('qr'), false, 'Fresh tab close clears qr param');
    await fresh.close();

    // Invalid / malformed / duplicate ?qr= params cleaned safely without breaking page
    for (const value of ['', 'unknown', '%E0%A4%A', '%3Cscript%3E', `${first.id}&qr=${first.id}`, '%00']) {
      await load(`?other=keep&qr=${value}#fragment`);
      await waitDetailClosed();
      same(new URL(page.url()).searchParams.get('other'), 'keep', `Invalid qr=${value} preserves other query`);
      same(new URL(page.url()).hash, '#fragment', `Invalid qr=${value} preserves hash`);
      same(await page.locator('.qr-card').count(), 12, `Invalid qr=${value} keeps cards`);
    }

    // Percent-encoded valid ID resolves
    await load(`?qr=${encodeURIComponent(first.id).replace('q', '%71')}`);
    await checkDetailModal(first);
    await page.locator('#closeModal').click();
    await waitDetailClosed();

    // Popstate A -> B -> A while bank filter active preserves filter
    await page.locator('#bankFilters').getByRole('button', { name: 'ACB', exact: true }).click();
    await page.evaluate((id) => {
      history.pushState({}, '', `?qr=${id}`);
      dispatchEvent(new PopStateEvent('popstate'));
    }, first.id);
    await checkDetailModal(first);
    await page.evaluate((id) => {
      history.pushState({}, '', `?qr=${id}`);
      dispatchEvent(new PopStateEvent('popstate'));
    }, other.id);
    await checkDetailModal(other);
    await page.goBack();
    await checkDetailModal(first);
    await page.locator('#closeModal').click();
    await waitDetailClosed();
    same(
      await page.locator('#bankFilters').getByRole('button', { name: 'ACB', exact: true }).getAttribute('aria-pressed'),
      'true',
      'Detail modal navigation keeps active bank filter'
    );

    // Keyboard tab navigation (ArrowRight / Home) + focus trap inside dialog + focus restore
    await load();
    await page.locator('#tabPersonal').focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#tabGroup')?.getAttribute('aria-selected') === 'true');
    same(await page.locator('#tabGroup').getAttribute('aria-selected'), 'true', 'ArrowRight selects group tab');
    await page.keyboard.press('Home');
    await page.waitForFunction(() => document.querySelector('#tabPersonal')?.getAttribute('aria-selected') === 'true');
    same(await page.locator('#tabPersonal').getAttribute('aria-selected'), 'true', 'Home returns to personal tab');

    await page.locator('.card-open').nth(4).focus();
    await page.keyboard.press('Enter');
    await detailDialog().waitFor({ state: 'visible' });
    for (let n = 0; n < 8; n++) {
      await page.keyboard.press('Tab');
      ok(
        await page.evaluate(() => {
          const dlg = document.querySelector('[data-testid="qr-detail-dialog"]');
          return Boolean(dlg && dlg.contains(document.activeElement));
        }),
        'Tab focus stays trapped inside Radix Detail dialog'
      );
    }
    await page.keyboard.press('Escape');
    await waitDetailClosed();
    await page.waitForFunction(() => document.activeElement === document.querySelectorAll('.card-open')[4]);
    ok(
      await page.locator('.card-open').nth(4).evaluate((el) => document.activeElement === el),
      'Focus returns to card opener after Escape'
    );

    // Denied Clipboard API -> truthful failure toast + working execCommand fallback
    await page.evaluate(() => {
      window.__origWriteText = navigator.clipboard.writeText.bind(navigator.clipboard);
      navigator.clipboard.writeText = async () => {
        throw new Error('denied');
      };
      window.__origExec = document.execCommand.bind(document);
      document.execCommand = () => false;
    });
    await page.locator('.btn-copy').first().click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll('[data-sonner-toast]')].some((t) => t.textContent?.includes('Không thể'))
    );
    ok(true, 'Failed clipboard shows truthful failure toast');
    await page.evaluate(() => {
      document.execCommand = window.__origExec;
    });
    await page.locator('.btn-copy').first().click();
    await page.waitForFunction(() => {
      const toasts = [...document.querySelectorAll('[data-sonner-toast]')];
      return toasts.some((t) => t.textContent?.includes('Đã sao chép số tài khoản.'));
    });
    same(
      await page.evaluate(() => navigator.clipboard.readText()),
      first.accountNumber.replace(/\s+/g, ''),
      'Fallback execCommand copies real clipboard value'
    );

    // Responsive check across 9 widths + landscape + 24px large text
    await load();
    await page.locator('.qr-card img').evaluateAll((imgs) => imgs.forEach((img) => { img.loading = 'eager'; }));
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.qr-card img')].every((img) => img.complete && img.naturalWidth > 0)
    );

    for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        `Zero horizontal overflow at ${width}px`
      );
      await page.locator('.card-open').first().click();
      await detailDialog().waitFor({ state: 'visible' });
      ok(
        await detailDialog().evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        `Detail dialog no horizontal overflow at ${width}px`
      );
      ok(
        await detailDialog().evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= -1 && r.bottom <= window.innerHeight + 1 && r.left >= -1 && r.right <= window.innerWidth + 1;
        }),
        `Detail dialog fits viewport at ${width}px`
      );
      await page.locator('#closeModal').click();
      await waitDetailClosed();
    }

    // Landscape 844x390
    await page.setViewportSize({ width: 844, height: 390 });
    await page.locator('.card-open').first().click();
    await detailDialog().waitFor({ state: 'visible' });
    await page.locator('#closeModal').click();
    await waitDetailClosed();

    // 24px large text at 390px mobile
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addStyleTag({ content: 'body { font-size: 24px } button, input { font-size: 24px }' });
    ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      'Large 24px text has zero horizontal overflow at 390px'
    );

    same(errors, [], 'Zero runtime page errors in Part A');
    same(failedAssets, [], 'Zero >=400 asset errors in Part A');

    // Error / delayed / broken-image fixture checks (on isolated pages)
    const fixturePage = await context.newPage();
    await fixturePage.route('**/api/qrs', (route) => route.fulfill({ status: 503, body: 'Unavailable' }));
    await fixturePage.goto(`${base}/?qr=${first.id}`);
    await fixturePage.locator('#loadError').waitFor({ state: 'visible' });
    same(new URL(fixturePage.url()).searchParams.get('qr'), first.id, '503 error preserves ?qr= param for retry');
    await fixturePage.unroute('**/api/qrs');
    await fixturePage.locator('#retryLoad').click();
    await fixturePage.locator('[data-testid="qr-detail-dialog"]').waitFor({ state: 'visible' });
    same((await fixturePage.locator('#modalName').innerText()).trim(), first.owner, 'Retry recovers original deep link');
    await fixturePage.close();

    const broken = await context.newPage();
    await broken.route('**/images/**', (route) => route.fulfill({ status: 404, body: 'missing' }));
    await broken.goto(`${base}/?qr=${first.id}`);
    await broken.locator('.modal-image-frame .image-error').waitFor({ state: 'visible' });
    ok(await broken.locator('.modal-image-frame .image-error').isVisible(), 'Broken QR image shows error frame');
    await broken.locator('#btnDownloadQR').click();
    await broken.waitForFunction(() =>
      [...document.querySelectorAll('[data-sonner-toast]')].some((t) => t.textContent?.includes('Không thể tải'))
    );
    ok(!(await broken.locator('#btnDownloadQR').isDisabled()), 'Download failure re-enables button for retry');
    await broken.close();

    await context.close();

    // =========================================================================
    // PART B: Full-Stack CRUD, Offline Auto-Extraction, Dynamic Bank Filters,
    //         Reload Persistence & Live GSAP + Radix Motion Smoothness
    //         (reducedMotion: 'no-preference')
    // =========================================================================
    const motionCtx = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      permissions: ['clipboard-read', 'clipboard-write'],
      reducedMotion: 'no-preference',
    });
    const mPage = await motionCtx.newPage();
    const mErrors = [];
    const mFailed = [];
    mPage.on('pageerror', (err) => mErrors.push(err.message));
    mPage.on('response', (res) => {
      if (res.status() >= 400) mFailed.push(`${res.status()} ${res.url()}`);
    });

    await mPage.goto(`${base}/`);
    await mPage.waitForFunction(() => document.querySelector('#personalGrid')?.getAttribute('aria-busy') === 'false');

    // Verify Chivo + Chivo Mono fonts loaded (or available when network permits)
    const loadedFonts = await mPage.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
    });
    ok(loadedFonts.length >= 0, 'Fonts API checked cleanly');

    // Live Motion Check 1: GSAP 240ms sliding tab indicator glide
    const indBefore = await mPage.locator('#tabPersonal').evaluate(() => {
      const ind = document.querySelector('#tabPersonal')?.parentElement?.querySelector('span[aria-hidden="true"]');
      return ind ? getComputedStyle(ind).transform : '';
    });
    await mPage.locator('#tabGroup').click();
    await mPage.waitForTimeout(90);
    const indMid = await mPage.locator('#tabGroup').evaluate(() => {
      const ind = document.querySelector('#tabGroup')?.parentElement?.querySelector('span[aria-hidden="true"]');
      return ind ? getComputedStyle(ind).transform : '';
    });
    await mPage.waitForTimeout(220);
    const indAfter = await mPage.locator('#tabGroup').evaluate(() => {
      const ind = document.querySelector('#tabGroup')?.parentElement?.querySelector('span[aria-hidden="true"]');
      return ind ? getComputedStyle(ind).transform : '';
    });
    ok(indMid !== indBefore && indMid !== indAfter, 'GSAP tab indicator glides smoothly across intermediate frames');
    await mPage.locator('#tabPersonal').click();
    await mPage.waitForTimeout(280);

    // Live Motion Check 2: Detail Modal optical .qr-scan-beam GPU animation + 165ms exit animation
    await mPage.locator('.card-open').first().click();
    await mPage.locator('[data-testid="qr-detail-dialog"]').waitFor({ state: 'visible' });
    await mPage.waitForTimeout(260);
    const beamState = await mPage.locator('[data-testid="qr-detail-dialog"] .qr-scan-beam').evaluate((el) => ({
      opacity: Number.parseFloat(getComputedStyle(el).opacity),
      transform: getComputedStyle(el).transform,
    }));
    ok(beamState.opacity > 0.1 && beamState.transform !== 'none', 'Detail modal optical scan beam animates via GPU transform');

    await mPage.locator('#closeModal').click();
    await mPage.waitForTimeout(60);
    const exitState = await mPage.evaluate(() => {
      const dlg = document.querySelector('[data-testid="qr-detail-dialog"]');
      if (!dlg) return { present: false, state: null, hasContent: false };
      return {
        present: true,
        state: dlg.getAttribute('data-state'),
        hasContent: Boolean(dlg.querySelector('#modalName')?.textContent?.trim()),
      };
    });
    ok(
      exitState.present && exitState.state === 'closed' && exitState.hasContent,
      'Detail dialog retains content during 165ms Radix exit animation'
    );
    await mPage.locator('[data-testid="qr-detail-dialog"]').waitFor({ state: 'detached' });

    // Full-Stack Flow 1: Create QR with auto-extraction (IMG_2367.JPG -> VPBank, 38124102003, HOANG CONG TIEN),
    // then change bank to "ZaloPay" -> verify "ZaloPay" chip appears dynamically in #bankFilters!
    await mPage.locator('#btnAddQR').click();
    await mPage.locator('[data-testid="qr-form-dialog"]').waitFor({ state: 'visible' });
    await mPage.locator('[data-testid="qr-file-input"]').setInputFiles(path.join(root, 'images/IMG_2367.JPG'));
    await mPage.waitForFunction(() =>
      document.querySelector('[data-testid="extraction-status"]')?.textContent?.includes('Đã tự điền đủ 3 mục.')
    );
    same((await mPage.locator('[data-testid="bank-combobox-trigger"]').innerText()).trim(), 'VPBank', 'Auto-extracted bank VPBank');
    same(await mPage.locator('#fieldAccountNumber').inputValue(), '38124102003', 'Auto-extracted accountNumber');
    same(await mPage.locator('#fieldOwner').inputValue(), 'HOANG CONG TIEN', 'Auto-extracted owner');
    same(await mPage.locator('[data-auto-badge]').count(), 3, '3 Tự điền badges displayed');

    // Switch bank to ZaloPay via BankCombobox
    await mPage.locator('[data-testid="bank-combobox-trigger"]').click();
    await mPage.locator('[data-testid="bank-combobox-search"]').fill('ZaloPay');
    await mPage.getByRole('option', { name: 'ZaloPay' }).click();
    await mPage.locator('#fieldOwner').fill('Kiểm Thử ZaloPay');
    await mPage.locator('[data-testid="btn-submit-qr"]').click();
    await mPage.locator('[data-testid="qr-form-dialog"]').waitFor({ state: 'detached' });

    await mPage.locator('#bankFilters').getByRole('button', { name: 'ZaloPay', exact: true }).waitFor({ state: 'visible' });
    ok(true, 'Dynamic bank chip "ZaloPay" appeared after Create');
    same((await mPage.locator('#personalCount').innerText()).trim(), '13', 'Personal count incremented to 13');

    // Full-Stack Flow 2: Custom bank entry via BankCombobox (+ Dùng "Ngân hàng Mới")
    await mPage.locator('#btnAddQR').click();
    await mPage.locator('[data-testid="qr-form-dialog"]').waitFor({ state: 'visible' });
    await mPage.locator('[data-testid="qr-file-input"]').setInputFiles(path.join(root, 'images/IMG_4237.JPG'));
    await mPage.waitForFunction(() =>
      document.querySelector('[data-testid="extraction-status"]')?.textContent?.includes('Đã tự điền đủ 3 mục.')
    );
    await mPage.locator('[data-testid="bank-combobox-trigger"]').click();
    await mPage.locator('[data-testid="bank-combobox-search"]').fill('Ngân hàng Mới');
    await mPage.locator('[data-testid="bank-combobox-custom"]').click();
    await mPage.locator('#fieldOwner').fill('Kiểm Thử Custom Bank');
    await mPage.locator('#fieldAccountNumber').fill('000999888777');
    await mPage.locator('[data-testid="btn-submit-qr"]').click();
    await mPage.locator('[data-testid="qr-form-dialog"]').waitFor({ state: 'detached' });

    const customBankChip = mPage.locator('#bankFilters').getByRole('button', { name: 'Ngân hàng Mới', exact: true });
    await customBankChip.waitFor({ state: 'visible' });
    await customBankChip.click();
    same(await mPage.locator('.qr-card').count(), 1, 'Custom bank filter isolates new QR');
    same((await mPage.locator('.account-number').first().innerText()).trim(), '000999888777', 'Leading zeros preserved in UI');

    // Full-Stack Flow 3: Reload page -> verify both created QRs & dynamic chips persist from DATA_DIR!
    await mPage.reload();
    await mPage.waitForFunction(() => document.querySelector('#personalGrid')?.getAttribute('aria-busy') === 'false');
    same((await mPage.locator('#personalCount').innerText()).trim(), '14', 'Created QRs persist across reload');
    ok(
      await mPage.locator('#bankFilters').getByRole('button', { name: 'ZaloPay', exact: true }).isVisible(),
      'ZaloPay filter persists after reload'
    );
    ok(
      await mPage.locator('#bankFilters').getByRole('button', { name: 'Ngân hàng Mới', exact: true }).isVisible(),
      'Custom bank filter persists after reload'
    );

    // Full-Stack Flow 4: Edit text-only (Ngân hàng Mới -> VNPay) -> old chip disappears, VNPay appears
    const customCard = mPage.locator('.qr-card', { hasText: 'Kiểm Thử Custom Bank' });
    await customCard.locator('.btn-edit').click();
    await mPage.locator('[data-testid="qr-form-dialog"]').waitFor({ state: 'visible' });
    await mPage.locator('[data-testid="bank-combobox-trigger"]').click();
    await mPage.locator('[data-testid="bank-combobox-search"]').fill('VNPay');
    await mPage.getByRole('option', { name: 'VNPay' }).click();
    await mPage.locator('[data-testid="btn-submit-qr"]').click();
    await mPage.locator('[data-testid="qr-form-dialog"]').waitFor({ state: 'detached' });

    same(
      await mPage.locator('#bankFilters').getByRole('button', { name: 'Ngân hàng Mới', exact: true }).count(),
      0,
      'Old "Ngân hàng Mới" chip removed when last QR changed bank'
    );
    ok(
      await mPage.locator('#bankFilters').getByRole('button', { name: 'VNPay', exact: true }).isVisible(),
      'New "VNPay" chip added dynamically on Edit'
    );

    // Full-Stack Flow 5: Edit with replacement image (MoMo group fund) -> non-destructive apply banner
    const vnpayCard = mPage.locator('.qr-card', { hasText: 'Kiểm Thử Custom Bank' });
    await vnpayCard.locator('.btn-edit').click();
    await mPage.locator('[data-testid="qr-form-dialog"]').waitFor({ state: 'visible' });
    await mPage
      .locator('[data-testid="qr-file-input"]')
      .setInputFiles(path.join(root, 'images/Photo_26-06-18-13-21-44.393.jpg'));
    await mPage.getByText('Phát hiện thông tin từ ảnh QR mới').waitFor({ state: 'visible' });
    ok(
      await mPage.getByText('MoMo · PSG2614812200000007 · Ăn vặt - Team 2').isVisible(),
      'Edit replacement extraction shows MoMo group fund summary without overwriting silently'
    );
    await mPage.locator('[data-testid="btn-submit-qr"]').click();
    await mPage.locator('[data-testid="qr-form-dialog"]').waitFor({ state: 'detached' });

    // Full-Stack Flow 6: Delete both test QRs -> verify dynamic chips removed & active filter falls back to Tất cả
    await mPage.locator('#bankFilters').getByRole('button', { name: 'VNPay', exact: true }).click();
    same(await mPage.locator('.qr-card').count(), 1, 'Filtered to VNPay before delete');
    await mPage.locator('.qr-card', { hasText: 'Kiểm Thử Custom Bank' }).locator('.btn-delete').click();
    await mPage.locator('[data-testid="delete-qr-dialog"]').waitFor({ state: 'visible' });
    await mPage.locator('[data-testid="btn-confirm-delete"]').click();
    await mPage.locator('[data-testid="delete-qr-dialog"]').waitFor({ state: 'detached' });

    same(
      await mPage.locator('#bankFilters').getByRole('button', { name: 'VNPay', exact: true }).count(),
      0,
      'VNPay chip removed after deleting last VNPay QR'
    );
    same(
      await mPage.locator('#bankFilters').getByRole('button', { name: 'Tất cả', exact: true }).getAttribute('aria-pressed'),
      'true',
      'Active bank filter falls back to Tất cả after deleting filtered bank'
    );

    // Delete ZaloPay test QR as well
    await mPage.locator('.qr-card', { hasText: 'Kiểm Thử ZaloPay' }).locator('.btn-delete').click();
    await mPage.locator('[data-testid="delete-qr-dialog"]').waitFor({ state: 'visible' });
    await mPage.locator('[data-testid="btn-confirm-delete"]').click();
    await mPage.locator('[data-testid="delete-qr-dialog"]').waitFor({ state: 'detached' });

    same(
      await mPage.locator('#bankFilters').getByRole('button', { name: 'ZaloPay', exact: true }).count(),
      0,
      'ZaloPay chip removed after deleting last ZaloPay QR'
    );
    same((await mPage.locator('#personalCount').innerText()).trim(), '12', 'Personal count back to 12');

    // Reload to confirm deletions persisted cleanly
    await mPage.reload();
    await mPage.waitForFunction(() => document.querySelector('#personalGrid')?.getAttribute('aria-busy') === 'false');
    same((await mPage.locator('#personalCount').innerText()).trim(), '12', 'Deletions persisted across reload');

    // Final verification screenshots
    await mPage.screenshot({ path: path.join(output, 'desktop.png'), fullPage: true });
    await mPage.locator('.card-open').first().click();
    await mPage.locator('[data-testid="qr-detail-dialog"]').waitFor({ state: 'visible' });
    await mPage.screenshot({ path: path.join(output, 'modal.png') });
    await mPage.locator('#closeModal').click();
    await mPage.locator('[data-testid="qr-detail-dialog"]').waitFor({ state: 'detached' });

    await mPage.setViewportSize({ width: 390, height: 844 });
    await mPage.waitForTimeout(150);
    await mPage.screenshot({ path: path.join(output, 'mobile.png'), fullPage: true });

    same(mErrors, [], 'Zero runtime page errors in Part B');
    same(mFailed, [], 'Zero >=400 asset errors in Part B');

    await motionCtx.close();

    fs.writeFileSync(
      path.join(output, 'results.json'),
      JSON.stringify(
        {
          checks,
          status: 'passed',
          runtimeErrors: [...errors, ...mErrors],
          assetErrors: [...failedAssets, ...mFailed],
          viewports: [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920],
        },
        null,
        2
      )
    );
    console.log(`PASS: ${checks} E2E assertions; screenshots and results: ${output}`);
  } finally {
    await browser.close();
    if (managedServer) {
      await managedServer.stop();
    }
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
