import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { stripDiacritics } from '../server/src/data/bankCatalog.js';
import { startServer } from '../server/src/index.js';
import { parseQrPayload } from '../server/src/services/qrExtractor.js';
import { QrStore } from '../server/src/services/qrStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const serverRequire = createRequire(path.join(REPO_ROOT, 'server', 'package.json'));
const sharp = serverRequire('sharp');

function normalizeAcct(value) {
  return String(value ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

function normalizeText(value) {
  return stripDiacritics(value).toLowerCase().replace(/\s+/g, ' ').trim();
}

describe('QR Hub Backend API, Offline QR/OCR Extraction & Security', () => {
  let tmpDataDir;
  let instance;
  let seedItems;

  before(async () => {
    tmpDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'qr-hub-api-test-'));
    seedItems = JSON.parse(await fs.readFile(path.join(REPO_ROOT, 'data.json'), 'utf8'));
    instance = await startServer({
      port: 0,
      host: '127.0.0.1',
      dataDir: tmpDataDir,
      seedDir: REPO_ROOT,
      frontendDistDir: path.join(tmpDataDir, 'nonexistent-dist'),
    });
  });

  after(async () => {
    if (instance) {
      await instance.shutdown();
    }
    if (tmpDataDir) {
      await fs.rm(tmpDataDir, { recursive: true, force: true });
    }
  });

  it('GET /api/health reports healthy status with warmed OCR and 13 seeded items', async () => {
    const res = await fetch(`${instance.url}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.status, 'healthy');
    assert.equal(body.ocrReady, true);
    assert.equal(body.itemCount, 13);
  });

  it('auto-seeds all 13 QRs verbatim and serves byte-exact original images (including filenames with spaces)', async () => {
    const res = await fetch(`${instance.url}/api/qrs`);
    assert.equal(res.status, 200);
    const items = await res.json();
    assert.equal(items.length, 13);
    assert.deepEqual(items, seedItems);

    for (const item of items) {
      const filename = path.basename(item.qrImage);
      const imgRes = await fetch(`${instance.url}/images/${encodeURIComponent(filename)}`);
      assert.equal(imgRes.status, 200, `Expected 200 for ${filename}`);
      assert.equal(imgRes.headers.get('x-content-type-options'), 'nosniff');
      assert.match(imgRes.headers.get('content-type') || '', /^image\/(png|jpeg|webp)$/);

      const receivedBytes = Buffer.from(await imgRes.arrayBuffer());
      const originalBytes = await fs.readFile(path.join(REPO_ROOT, item.qrImage));
      assert.equal(
        Buffer.compare(receivedBytes, originalBytes),
        0,
        `Served bytes must match original seed file for ${filename}`
      );
    }
  });

  it('POST /api/extract-qr achieves 13/13 accuracy across all 13 real QR images (bank, leading-zero account, owner, type)', async () => {
    for (let i = 0; i < seedItems.length; i++) {
      const expected = seedItems[i];
      const filename = path.basename(expected.qrImage);
      const buf = await fs.readFile(path.join(REPO_ROOT, expected.qrImage));
      const ext = path.extname(filename).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : 'image/jpeg';

      // Alternate between 'image' and 'qrImage' multipart field names to verify both work
      const fieldName = i % 2 === 0 ? 'image' : 'qrImage';
      const form = new FormData();
      form.append(fieldName, new Blob([buf], { type: mime }), filename);

      const res = await fetch(`${instance.url}/api/extract-qr`, { method: 'POST', body: form });
      assert.equal(res.status, 200, `Extract failed for ${filename}`);
      const data = await res.json();

      assert.equal(data.detected, true, `detected=true for ${filename}`);
      assert.equal(
        data.bank.toLowerCase(),
        expected.bank.toLowerCase(),
        `Bank mismatch for ${filename}: got ${data.bank}, expected ${expected.bank}`
      );
      assert.equal(
        normalizeAcct(data.accountNumber),
        normalizeAcct(expected.accountNumber),
        `Account mismatch for ${filename}: got ${data.accountNumber}, expected ${expected.accountNumber}`
      );
      if (expected.accountNumber.startsWith('0')) {
        assert.ok(
          data.accountNumber.startsWith('0'),
          `Leading zero lost for ${filename}: ${data.accountNumber}`
        );
      }
      assert.equal(
        normalizeText(data.owner),
        normalizeText(expected.owner),
        `Owner mismatch for ${filename}: got "${data.owner}", expected "${expected.owner}"`
      );
      if (expected.type === 'group') {
        assert.equal(data.owner, expected.owner, 'MoMo group fund should preserve exact Vietnamese diacritics');
      }
      assert.equal(data.type, expected.type, `Type mismatch for ${filename}`);
      assert.equal(data.confidence, 'high');
      assert.deepEqual(data.extractedFields, ['bank', 'accountNumber', 'owner']);
    }
  });

  it('POST /api/extract-qr returns 200 { detected: false } gracefully for a valid non-QR PNG', async () => {
    const blankPng = await sharp({
      create: { width: 120, height: 120, channels: 4, background: { r: 245, g: 248, b: 250, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const form = new FormData();
    form.append('image', new Blob([blankPng], { type: 'image/png' }), 'blank.png');

    const res = await fetch(`${instance.url}/api/extract-qr`, { method: 'POST', body: form });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.detected, false);
    assert.equal(body.bank, null);
    assert.equal(body.accountNumber, null);
    assert.equal(body.owner, null);
    assert.equal(body.confidence, 'none');
    assert.deepEqual(body.extractedFields, []);
  });

  it('parseQrPayload handles native MoMo, ZaloPay BIN, Viettel Money BIN, VNPay EMVCo, and ShopeePay URI', () => {
    const momo = parseQrPayload('2|99|0912345678|TRAN VAN B|b@example.com|0|0|0||transfer_myqr');
    assert.equal(momo.bank, 'MoMo');
    assert.equal(momo.accountNumber, '0912345678');
    assert.equal(momo.owner, 'TRAN VAN B');
    assert.equal(momo.type, 'personal');

    const zalopay = parseQrPayload(
      '00020101021138540010A00000072701240006971101011009876543210208QRIBFTTA53037045802VN6304ABCD'
    );
    assert.equal(zalopay.bank, 'ZaloPay');
    assert.equal(zalopay.accountNumber, '0987654321');

    const viettel = parseQrPayload(
      '00020101021138540010A00000072701240006971005011009112233440208QRIBFTTA53037045802VN6304ABCD'
    );
    assert.equal(viettel.bank, 'Viettel Money');
    assert.equal(viettel.accountNumber, '0911223344');

    const vnpay = parseQrPayload('00020101021126280010A0000007750110010099887753037045802VN6304ABCD');
    assert.equal(vnpay.bank, 'VNPay');
    assert.equal(vnpay.accountNumber, '0100998877');

    const shopee = parseQrPayload('https://shopeepay.vn/pay/abc123');
    assert.equal(shopee.bank, 'ShopeePay');
  });

  it('supports full CRUD lifecycle, restart persistence, image replacement GC, and deletion GC', async () => {
    const pngImg = await sharp({
      create: { width: 64, height: 64, channels: 4, background: { r: 13, g: 116, b: 128, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const webpImg = await sharp({
      create: { width: 64, height: 64, channels: 4, background: { r: 31, g: 48, b: 56, alpha: 1 } },
    })
      .webp()
      .toBuffer();

    // 1. Create with new bank "ZaloPay" and leading-zero account
    const createForm = new FormData();
    createForm.append('owner', 'Trần Minh Khôi');
    createForm.append('bank', 'ZaloPay');
    createForm.append('accountNumber', '00123456789');
    createForm.append('type', 'personal');
    createForm.append('image', new Blob([pngImg], { type: 'image/png' }), 'zalopay.png');

    const createRes = await fetch(`${instance.url}/api/qrs`, { method: 'POST', body: createForm });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.match(created.id, /^qr-[0-9a-f]{12}$/);
    assert.equal(created.owner, 'Trần Minh Khôi');
    assert.equal(created.bank, 'ZaloPay');
    assert.equal(created.accountNumber, '00123456789');
    assert.equal(created.type, 'personal');
    assert.match(created.qrImage, /^images\/qr-[0-9a-f]{12}\.png$/);

    const firstImgFilename = path.basename(created.qrImage);
    const firstImgRes = await fetch(`${instance.url}/images/${encodeURIComponent(firstImgFilename)}`);
    assert.equal(firstImgRes.status, 200);
    assert.equal(Buffer.compare(Buffer.from(await firstImgRes.arrayBuffer()), pngImg), 0);

    // 2. Restart server on the exact same DATA_DIR to verify disk persistence (no re-seed overwrite)
    await instance.shutdown();
    instance = await startServer({
      port: 0,
      host: '127.0.0.1',
      dataDir: tmpDataDir,
      seedDir: REPO_ROOT,
      frontendDistDir: path.join(tmpDataDir, 'nonexistent-dist'),
    });

    const afterRestartRes = await fetch(`${instance.url}/api/qrs`);
    const afterRestartItems = await afterRestartRes.json();
    assert.equal(afterRestartItems.length, 14);
    assert.ok(afterRestartItems.some((item) => item.id === created.id && item.accountNumber === '00123456789'));

    // 3. Edit text-only (no replacement image) -> keeps exact same image file
    const textEditForm = new FormData();
    textEditForm.append('owner', 'Quỹ Cà Phê - Team 3');
    textEditForm.append('bank', 'Viettel Money');
    textEditForm.append('accountNumber', '00123456789');
    textEditForm.append('type', 'group');

    const textEditRes = await fetch(`${instance.url}/api/qrs/${created.id}`, {
      method: 'PUT',
      body: textEditForm,
    });
    assert.equal(textEditRes.status, 200);
    const textEdited = await textEditRes.json();
    assert.equal(textEdited.id, created.id);
    assert.equal(textEdited.owner, 'Quỹ Cà Phê - Team 3');
    assert.equal(textEdited.bank, 'Viettel Money');
    assert.equal(textEdited.type, 'group');
    assert.equal(textEdited.qrImage, created.qrImage);

    // 4. Edit with replacement WebP image (via qrImage field) -> saves new WebP and GCs old PNG
    const imgEditForm = new FormData();
    imgEditForm.append('owner', 'Quỹ Cà Phê - Team 3');
    imgEditForm.append('bank', 'Viettel Money');
    imgEditForm.append('accountNumber', '00123456789');
    imgEditForm.append('type', 'group');
    imgEditForm.append('qrImage', new Blob([webpImg], { type: 'image/webp' }), 'new.webp');

    const imgEditRes = await fetch(`${instance.url}/api/qrs/${created.id}`, {
      method: 'PUT',
      body: imgEditForm,
    });
    assert.equal(imgEditRes.status, 200);
    const imgEdited = await imgEditRes.json();
    assert.match(imgEdited.qrImage, /^images\/qr-[0-9a-f]{12}\.webp$/);
    assert.notEqual(imgEdited.qrImage, created.qrImage);

    const oldImgAfterReplace = await fetch(`${instance.url}/images/${encodeURIComponent(firstImgFilename)}`);
    assert.equal(oldImgAfterReplace.status, 404, 'Old replaced image should be garbage-collected');

    const newImgFilename = path.basename(imgEdited.qrImage);
    const newImgRes = await fetch(`${instance.url}/images/${encodeURIComponent(newImgFilename)}`);
    assert.equal(newImgRes.status, 200);
    assert.equal(newImgRes.headers.get('content-type'), 'image/webp');
    assert.equal(Buffer.compare(Buffer.from(await newImgRes.arrayBuffer()), webpImg), 0);

    // 5. Delete item -> removes from store and GCs image
    const delRes = await fetch(`${instance.url}/api/qrs/${created.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);
    assert.deepEqual(await delRes.json(), { ok: true, id: created.id });

    const imgAfterDelete = await fetch(`${instance.url}/images/${encodeURIComponent(newImgFilename)}`);
    assert.equal(imgAfterDelete.status, 404, 'Deleted item image should be garbage-collected');

    const listAfterDelete = await (await fetch(`${instance.url}/api/qrs`)).json();
    assert.equal(listAfterDelete.length, 13);

    const delAgain = await fetch(`${instance.url}/api/qrs/${created.id}`, { method: 'DELETE' });
    assert.equal(delAgain.status, 404);
  });

  it('does not re-seed when qrs.json already exists as an empty array []', async () => {
    const emptyDir = await fs.mkdtemp(path.join(os.tmpdir(), 'qr-hub-empty-store-'));
    try {
      await fs.mkdir(path.join(emptyDir, 'images'), { recursive: true });
      await fs.writeFile(path.join(emptyDir, 'qrs.json'), '[]\n', 'utf8');
      const store = new QrStore({ dataDir: emptyDir, seedDir: REPO_ROOT });
      await store.init();
      assert.equal(store.count(), 0);
    } finally {
      await fs.rm(emptyDir, { recursive: true, force: true });
    }
  });

  it('enforces upload security, validation, path traversal containment, and JSON 404s', async () => {
    // 1. Reject SVG disguised as PNG -> 415
    const svgForm = new FormData();
    svgForm.append('image', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], { type: 'image/png' }), 'evil.png');
    const svgRes = await fetch(`${instance.url}/api/extract-qr`, { method: 'POST', body: svgForm });
    assert.equal(svgRes.status, 415);
    assert.equal((await svgRes.json()).code, 'UNSUPPORTED_MEDIA_TYPE');

    // 2. Reject HTML disguised as JPG -> 415
    const htmlForm = new FormData();
    htmlForm.append('image', new Blob(['<!doctype html><html><body>hi</body></html>'], { type: 'image/jpeg' }), 'evil.jpg');
    const htmlRes = await fetch(`${instance.url}/api/extract-qr`, { method: 'POST', body: htmlForm });
    assert.equal(htmlRes.status, 415);

    // 3. Reject corrupted PNG header (valid 8-byte magic + garbage body) -> 415
    const fakePng = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('not-real-png-chunks')]);
    const fakePngForm = new FormData();
    fakePngForm.append('image', new Blob([fakePng], { type: 'image/png' }), 'corrupt.png');
    const fakePngRes = await fetch(`${instance.url}/api/extract-qr`, { method: 'POST', body: fakePngForm });
    assert.equal(fakePngRes.status, 415);

    // 4. Reject > 10 MB upload -> 413
    const hugeBuf = Buffer.alloc(10 * 1024 * 1024 + 1024, 0x41);
    const hugeForm = new FormData();
    hugeForm.append('image', new Blob([hugeBuf], { type: 'image/png' }), 'huge.png');
    const hugeRes = await fetch(`${instance.url}/api/extract-qr`, { method: 'POST', body: hugeForm });
    assert.equal(hugeRes.status, 413);
    assert.equal((await hugeRes.json()).code, 'FILE_TOO_LARGE');

    // 5. Reject missing required fields on POST /api/qrs -> 400
    const tinyPng = await sharp({
      create: { width: 16, height: 16, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const missingFieldsForm = new FormData();
    missingFieldsForm.append('owner', '');
    missingFieldsForm.append('bank', 'Vietcombank');
    missingFieldsForm.append('accountNumber', '0123456789');
    missingFieldsForm.append('type', 'personal');
    missingFieldsForm.append('image', new Blob([tinyPng], { type: 'image/png' }), 'a.png');
    const missingRes = await fetch(`${instance.url}/api/qrs`, { method: 'POST', body: missingFieldsForm });
    assert.equal(missingRes.status, 400);
    assert.equal((await missingRes.json()).code, 'VALIDATION_ERROR');

    // 6. Reject missing image on POST /api/qrs -> 400
    const noImageForm = new FormData();
    noImageForm.append('owner', 'Test User');
    noImageForm.append('bank', 'Vietcombank');
    noImageForm.append('accountNumber', '0123456789');
    noImageForm.append('type', 'personal');
    const noImageRes = await fetch(`${instance.url}/api/qrs`, { method: 'POST', body: noImageForm });
    assert.equal(noImageRes.status, 400);

    // 7. Reject path traversal on GET /images/:filename -> 400 or 404
    const trav1 = await fetch(`${instance.url}/images/..%2Fdata.json`);
    assert.ok([400, 404].includes(trav1.status), `Expected 400/404 for traversal, got ${trav1.status}`);
    const trav2 = await fetch(`${instance.url}/images/..%2Fqrs.json`);
    assert.ok([400, 404].includes(trav2.status), `Expected 400/404 for traversal, got ${trav2.status}`);

    // 8. Unknown /api/* route returns JSON 404
    const unknownApi = await fetch(`${instance.url}/api/nope`);
    assert.equal(unknownApi.status, 404);
    assert.match(unknownApi.headers.get('content-type') || '', /application\/json/);
    assert.equal((await unknownApi.json()).code, 'NOT_FOUND');
  });
});
