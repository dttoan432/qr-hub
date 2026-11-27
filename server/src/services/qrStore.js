import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export class QrStore {
  constructor({ dataDir, seedDir }) {
    this.dataDir = path.resolve(dataDir);
    this.seedDir = path.resolve(seedDir);
    this.dataFile = path.join(this.dataDir, 'qrs.json');
    this.imagesDir = path.join(this.dataDir, 'images');
    this.items = [];
    this.initialized = false;
    this._writeQueue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(this.imagesDir, { recursive: true });

    let exists = false;
    try {
      await fs.access(this.dataFile);
      exists = true;
    } catch {
      exists = false;
    }

    if (!exists) {
      await this._seedInitialData();
    }

    const raw = await fs.readFile(this.dataFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error(`Invalid QR data store format at ${this.dataFile}: expected JSON array`);
    }
    this.items = parsed.map((item) => ({ ...item }));
    this.initialized = true;
    return this.items.length;
  }

  async _seedInitialData() {
    const seedJsonPath = path.join(this.seedDir, 'data.json');
    const seedImagesDir = path.join(this.seedDir, 'images');

    let seedItems = [];
    try {
      const raw = await fs.readFile(seedJsonPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        seedItems = parsed;
      }
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }

    let copiedImages = 0;
    try {
      const entries = await fs.readdir(seedImagesDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const src = path.join(seedImagesDir, entry.name);
        const dest = path.join(this.imagesDir, entry.name);
        try {
          await fs.copyFile(src, dest, fs.constants.COPYFILE_EXCL);
          copiedImages++;
        } catch (err) {
          if (err.code !== 'EEXIST') throw err;
        }
      }
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }

    await this._writeJsonAtomic(seedItems);
    console.log(`[seed] Seeded ${seedItems.length} QR items and ${copiedImages} images into ${this.dataDir}`);
  }

  _enqueueWrite(task) {
    const next = this._writeQueue.then(task, task);
    this._writeQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  async _writeJsonAtomic(items) {
    const tmpName = `qrs.json.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`;
    const tmpPath = path.join(this.dataDir, tmpName);
    const payload = `${JSON.stringify(items, null, 2)}\n`;

    let fh = null;
    try {
      fh = await fs.open(tmpPath, 'wx', 0o600);
      await fh.writeFile(payload, 'utf8');
      await fh.sync();
      await fh.close();
      fh = null;
      await fs.rename(tmpPath, this.dataFile);
    } catch (err) {
      if (fh) {
        try {
          await fh.close();
        } catch {
          // ignore close failure on cleanup path
        }
      }
      try {
        await fs.unlink(tmpPath);
      } catch {
        // ignore missing tmp cleanup
      }
      throw err;
    }
  }

  async _writeImageFile(buffer, ext) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const filename = `qr-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const fullPath = path.join(this.imagesDir, filename);
      try {
        const fh = await fs.open(fullPath, 'wx', 0o644);
        try {
          await fh.writeFile(buffer);
          await fh.sync();
        } finally {
          await fh.close();
        }
        return filename;
      } catch (err) {
        if (err.code === 'EEXIST') continue;
        throw err;
      }
    }
    throw new Error('Unable to allocate unique QR image filename');
  }

  async _safeDeleteUnreferencedImage(qrImagePath, remainingItems) {
    if (!qrImagePath) return;
    const filename = path.basename(String(qrImagePath));
    if (!filename || filename === '.' || filename === '..') return;

    const stillReferenced = remainingItems.some(
      (item) => path.basename(String(item.qrImage ?? '')) === filename
    );
    if (stillReferenced) return;

    const resolvedDir = path.resolve(this.imagesDir);
    const candidate = path.resolve(resolvedDir, filename);
    if (!candidate.startsWith(`${resolvedDir}${path.sep}`)) return;

    try {
      await fs.unlink(candidate);
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.warn(`[qrStore] Failed to remove unreferenced image ${filename}: ${err.message}`);
      }
    }
  }

  _generateId(existingItems) {
    const existingIds = new Set(existingItems.map((i) => i.id));
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = `qr-${crypto.randomBytes(6).toString('hex')}`;
      if (!existingIds.has(candidate)) return candidate;
    }
    return `qr-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }

  list() {
    return this.items.map((item) => ({ ...item }));
  }

  getById(id) {
    const found = this.items.find((item) => item.id === id);
    return found ? { ...found } : null;
  }

  count() {
    return this.items.length;
  }

  create({ type, bank, owner, accountNumber, imageBuffer, imageExt }) {
    return this._enqueueWrite(async () => {
      const filename = await this._writeImageFile(imageBuffer, imageExt);
      const newItem = {
        id: this._generateId(this.items),
        type,
        bank,
        owner,
        accountNumber,
        qrImage: `images/${filename}`,
      };
      const nextItems = [...this.items, newItem];
      try {
        await this._writeJsonAtomic(nextItems);
      } catch (err) {
        await this._safeDeleteUnreferencedImage(newItem.qrImage, this.items);
        throw err;
      }
      this.items = nextItems;
      return { ...newItem };
    });
  }

  update(id, { type, bank, owner, accountNumber, imageBuffer = null, imageExt = null }) {
    return this._enqueueWrite(async () => {
      const idx = this.items.findIndex((item) => item.id === id);
      if (idx === -1) return null;

      const existing = this.items[idx];
      let nextQrImage = existing.qrImage;
      let writtenNewImage = null;

      if (imageBuffer && imageExt) {
        const filename = await this._writeImageFile(imageBuffer, imageExt);
        nextQrImage = `images/${filename}`;
        writtenNewImage = nextQrImage;
      }

      const updated = {
        ...existing,
        id: existing.id,
        type,
        bank,
        owner,
        accountNumber,
        qrImage: nextQrImage,
      };

      const nextItems = this.items.map((item, i) => (i === idx ? updated : item));
      try {
        await this._writeJsonAtomic(nextItems);
      } catch (err) {
        if (writtenNewImage) {
          await this._safeDeleteUnreferencedImage(writtenNewImage, this.items);
        }
        throw err;
      }

      this.items = nextItems;
      if (writtenNewImage && existing.qrImage !== nextQrImage) {
        await this._safeDeleteUnreferencedImage(existing.qrImage, this.items);
      }
      return { ...updated };
    });
  }

  remove(id) {
    return this._enqueueWrite(async () => {
      const existing = this.items.find((item) => item.id === id);
      if (!existing) return null;

      const nextItems = this.items.filter((item) => item.id !== id);
      await this._writeJsonAtomic(nextItems);
      this.items = nextItems;

      await this._safeDeleteUnreferencedImage(existing.qrImage, this.items);
      return { ...existing };
    });
  }
}
