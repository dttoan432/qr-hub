import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createWorker } from 'tesseract.js';

const require = createRequire(import.meta.url);

async function resolveLangPath(lang, tessdataDir) {
  if (tessdataDir) {
    const expectedFile = path.join(tessdataDir, `${lang}.traineddata.gz`);
    try {
      await fs.access(expectedFile);
      return tessdataDir;
    } catch {
      // Fall back to @tesseract.js-data package below
    }
  }

  const pkg = require(`@tesseract.js-data/${lang}`);
  const bestIntDir = `${pkg.langPath}_best_int`;
  try {
    await fs.access(path.join(bestIntDir, `${lang}.traineddata.gz`));
    return bestIntDir;
  } catch {
    return pkg.langPath;
  }
}

export class OcrService {
  constructor({ tessdataDir = null } = {}) {
    this.tessdataDir = tessdataDir;
    this._workers = { eng: null, vie: null };
    this._initPromises = { eng: null, vie: null };
    this._queues = { eng: Promise.resolve(), vie: Promise.resolve() };
    this._terminated = false;
  }

  isReady() {
    return Boolean(this._workers.eng && this._workers.vie && !this._terminated);
  }

  async _ensureWorker(lang) {
    if (this._terminated) {
      throw new Error('OcrService has been terminated');
    }
    if (this._workers[lang]) return this._workers[lang];
    if (!this._initPromises[lang]) {
      this._initPromises[lang] = (async () => {
        const langPath = await resolveLangPath(lang, this.tessdataDir);
        const worker = await createWorker(lang, 1, {
          langPath,
          cacheMethod: 'none',
          gzip: true,
          logger: () => {},
        });
        await worker.setParameters({ tessedit_pageseg_mode: '3' });
        if (this._terminated) {
          await worker.terminate();
          throw new Error('OcrService terminated during initialization');
        }
        this._workers[lang] = worker;
        return worker;
      })().catch((err) => {
        this._initPromises[lang] = null;
        throw err;
      });
    }
    return this._initPromises[lang];
  }

  async init() {
    await Promise.all([this._ensureWorker('eng'), this._ensureWorker('vie')]);
  }

  recognize(lang, imageBuffer) {
    const targetLang = lang === 'vie' ? 'vie' : 'eng';
    const run = async () => {
      const worker = await this._ensureWorker(targetLang);
      const res = await worker.recognize(imageBuffer);
      const text = res?.data?.text ?? '';
      return text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    };

    const next = this._queues[targetLang].then(run, run);
    this._queues[targetLang] = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  async terminate() {
    this._terminated = true;
    const langs = ['eng', 'vie'];
    await Promise.all(
      langs.map(async (lang) => {
        try {
          await this._queues[lang];
        } catch {
          // ignore pending recognition failures during shutdown
        }
        const worker = this._workers[lang];
        this._workers[lang] = null;
        this._initPromises[lang] = null;
        if (worker) {
          try {
            await worker.terminate();
          } catch {
            // ignore double-terminate
          }
        }
      })
    );
  }
}
