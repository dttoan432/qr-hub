import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';

const require = createRequire(import.meta.url);

let zxingReadyPromise = null;

async function resolveZXingWasmPath() {
  const entry = require.resolve('zxing-wasm/reader');
  let dir = path.dirname(entry);
  for (let depth = 0; depth < 6; depth++) {
    const candidate = path.join(dir, 'dist', 'reader', 'zxing_reader.wasm');
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      const siblingCandidate = path.join(dir, 'reader', 'zxing_reader.wasm');
      try {
        await fs.access(siblingCandidate);
        return siblingCandidate;
      } catch {
        dir = path.dirname(dir);
      }
    }
  }
  throw new Error('Could not locate local zxing_reader.wasm inside zxing-wasm package');
}

async function ensureZXingReady() {
  if (!zxingReadyPromise) {
    zxingReadyPromise = (async () => {
      const wasmPath = await resolveZXingWasmPath();
      const wasmBuf = await fs.readFile(wasmPath);
      const wasmBinary = wasmBuf.buffer.slice(wasmBuf.byteOffset, wasmBuf.byteOffset + wasmBuf.byteLength);
      await prepareZXingModule({
        overrides: { wasmBinary },
        fireImmediately: true,
      });
    })().catch((err) => {
      zxingReadyPromise = null;
      throw err;
    });
  }
  return zxingReadyPromise;
}

const ZXING_OPTIONS = Object.freeze({
  formats: ['QRCode'],
  tryHarder: true,
  tryRotate: true,
  tryInvert: true,
  tryDownscale: true,
});

function toImageDataLike(buffer, width, height) {
  return {
    data: new Uint8ClampedArray(buffer.buffer, buffer.byteOffset, buffer.byteLength),
    width,
    height,
  };
}

function jsqrLocationToPosition(loc) {
  if (!loc) return null;
  return {
    topLeft: { x: Math.round(loc.topLeftCorner.x), y: Math.round(loc.topLeftCorner.y) },
    topRight: { x: Math.round(loc.topRightCorner.x), y: Math.round(loc.topRightCorner.y) },
    bottomLeft: { x: Math.round(loc.bottomLeftCorner.x), y: Math.round(loc.bottomLeftCorner.y) },
    bottomRight: { x: Math.round(loc.bottomRightCorner.x), y: Math.round(loc.bottomRightCorner.y) },
  };
}

export async function warmQrDecoder() {
  await ensureZXingReady();
}

export async function decodeQrFromBuffer(imageBuffer, { limitInputPixels = 40_000_000 } = {}) {
  await ensureZXingReady();

  // Stage A: EXIF auto-orient + raw RGBA
  const { data: rgba, info } = await sharp(imageBuffer, { limitInputPixels })
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const imageData = toImageDataLike(rgba, info.width, info.height);
  const zxingPrimary = await readBarcodes(imageData, ZXING_OPTIONS);
  if (zxingPrimary[0]?.text) {
    return {
      text: zxingPrimary[0].text,
      position: zxingPrimary[0].position ?? null,
      decoder: 'zxing-wasm',
      width: info.width,
      height: info.height,
    };
  }

  // Stage B: Enhanced grayscale + normalized contrast retry with zxing-wasm
  const enhanced = await sharp(imageBuffer, { limitInputPixels })
    .rotate()
    .grayscale()
    .normalize()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const zxingEnhanced = await readBarcodes(
    toImageDataLike(enhanced.data, enhanced.info.width, enhanced.info.height),
    ZXING_OPTIONS
  );
  if (zxingEnhanced[0]?.text) {
    return {
      text: zxingEnhanced[0].text,
      position: zxingEnhanced[0].position ?? null,
      decoder: 'zxing-wasm-enhanced',
      width: info.width,
      height: info.height,
    };
  }

  // Stage C: jsQR fallback on raw RGBA
  const jsqrRaw = jsQR(imageData.data, info.width, info.height);
  if (jsqrRaw?.data) {
    return {
      text: jsqrRaw.data,
      position: jsqrLocationToPosition(jsqrRaw.location),
      decoder: 'jsqr',
      width: info.width,
      height: info.height,
    };
  }

  // Stage D: jsQR fallback on downscaled RGBA for oversized camera photos
  if (info.width > 1500) {
    const scale = 1200 / info.width;
    const resized = await sharp(imageBuffer, { limitInputPixels })
      .rotate()
      .resize({ width: 1200 })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const jsqrScaled = jsQR(
      new Uint8ClampedArray(resized.data.buffer, resized.data.byteOffset, resized.data.byteLength),
      resized.info.width,
      resized.info.height
    );
    if (jsqrScaled?.data) {
      const pos = jsqrLocationToPosition(jsqrScaled.location);
      const scaledPos = pos
        ? {
            topLeft: { x: Math.round(pos.topLeft.x / scale), y: Math.round(pos.topLeft.y / scale) },
            topRight: { x: Math.round(pos.topRight.x / scale), y: Math.round(pos.topRight.y / scale) },
            bottomLeft: { x: Math.round(pos.bottomLeft.x / scale), y: Math.round(pos.bottomLeft.y / scale) },
            bottomRight: { x: Math.round(pos.bottomRight.x / scale), y: Math.round(pos.bottomRight.y / scale) },
          }
        : null;
      return {
        text: jsqrScaled.data,
        position: scaledPos,
        decoder: 'jsqr-scaled',
        width: info.width,
        height: info.height,
      };
    }
  }

  return {
    text: null,
    position: null,
    decoder: null,
    width: info.width,
    height: info.height,
  };
}
