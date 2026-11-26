import { AiEngineId, AiProgressState } from '../types/studio';

// Native un-bundled ESM dynamic importer so Vite/Rollup never mangles WASM/WebGPU exports
const importModule = new Function('url', 'return import(url)') as (url: string) => Promise<any>;

const TRANSFORMERS_CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3';
const TRANSFORMERS_WASM_PATHS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3/dist/';
const IMGLY_CDN = 'https://esm.sh/@imgly/background-removal@1.5.5';
const IMGLY_DATA_PATH = 'https://staticimgly.com/@imgly/background-removal-data/1.5.5/dist/';
const GRADIO_CDN = 'https://cdn.jsdelivr.net/npm/@gradio/client/+esm';

const CACHED_MODEL_SPEC_KEY = 'pixelclear_rmbg_cached_spec_v1';

export interface MattingResult {
  originalImage: HTMLImageElement;
  maskCanvas: HTMLCanvasElement;
  engineUsed: AiEngineId;
  fallbackNotice?: 'cloud' | 'imgly';
}

interface ModelAttempt {
  id: string;
  dtype: 'fp16' | 'q8';
}

interface CachedTransformersModel {
  modelId: string;
  dtype: 'fp16' | 'q8';
  model: any;
  processor: any;
  RawImage: any;
}

let cachedTransformers: CachedTransformersModel | null = null;
let cachedTransformersPromise: Promise<CachedTransformersModel> | null = null;

function readSavedModelSpec(): ModelAttempt | null {
  try {
    const raw = localStorage.getItem(CACHED_MODEL_SPEC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.id === 'string' &&
      (parsed.dtype === 'fp16' || parsed.dtype === 'q8')
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveModelSpec(spec: ModelAttempt): void {
  try {
    localStorage.setItem(CACHED_MODEL_SPEC_KEY, JSON.stringify(spec));
  } catch {
    // ignore storage errors
  }
}

/**
 * Inspects browser Cache Storage (and IndexedDB for IMG.LY) BEFORE loading
 * so we NEVER re-download models or show a misleading download UI when cached.
 */
export async function isEngineCachedInBrowser(engine: AiEngineId = 'rmbg'): Promise<boolean> {
  if (engine === 'rmbg' && cachedTransformers) return true;
  try {
    if (typeof window === 'undefined' || !('caches' in window)) return false;

    if (engine === 'rmbg') {
      const cacheNames = await caches.keys();
      for (const name of cacheNames) {
        if (!name.includes('transformers')) continue;
        const cache = await caches.open(name);
        const keys = await cache.keys();
        const hasOnnx = keys.some(
          (req) =>
            req.url.includes('.onnx') &&
            (req.url.includes('RMBG-1.4') || req.url.includes('modnet'))
        );
        if (hasOnnx) return true;
      }
      return false;
    }

    if (engine === 'imgly') {
      const cacheNames = await caches.keys();
      for (const name of cacheNames) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        if (keys.some((req) => req.url.includes('staticimgly.com'))) {
          return true;
        }
      }
      // Also check IndexedDB if supported (imgly often stores chunks in opfs/idb/cache)
      if ('databases' in indexedDB) {
        const dbs = await (indexedDB as any).databases();
        if (Array.isArray(dbs) && dbs.some((d: any) => String(d.name || '').includes('imgly'))) {
          return true;
        }
      }
    }
  } catch {
    return false;
  }
  return false;
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

export async function urlToBlob(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch image blob (${response.status})`);
  }
  return response.blob();
}

async function detectWorkingDevice(): Promise<'webgpu' | 'wasm'> {
  try {
    const nav = navigator as Navigator & { gpu?: { requestAdapter: () => Promise<any> } };
    if (!nav.gpu) return 'wasm';
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) return 'wasm';
    const device = await adapter.requestDevice();
    if (device) {
      return 'wasm';
    }
  } catch {
    return 'wasm';
  }
  return 'wasm';
}

async function getTransformersEngine(
  onProgress: (state: Partial<AiProgressState>) => void
): Promise<CachedTransformersModel> {
  if (cachedTransformers) {
    return cachedTransformers;
  }
  if (cachedTransformersPromise) {
    return cachedTransformersPromise;
  }

  cachedTransformersPromise = (async () => {
    const alreadyCached = await isEngineCachedInBrowser('rmbg');
    const savedSpec = readSavedModelSpec();

    if (alreadyCached) {
      onProgress({ phase: 'loading-cached', percent: 45 });
    }

    const tf = await importModule(TRANSFORMERS_CDN);
    const { env, AutoModel, AutoProcessor, RawImage } = tf;

    env.allowLocalModels = false;
    env.useBrowserCache = true;
    if (env.backends?.onnx?.wasm) {
      env.backends.onnx.wasm.wasmPaths = TRANSFORMERS_WASM_PATHS;
      env.backends.onnx.wasm.numThreads =
        typeof window !== 'undefined' && window.crossOriginIsolated
          ? Math.min(4, navigator.hardwareConcurrency || 2)
          : 1;
    }

    const device = await detectWorkingDevice();
    const fileProgress = new Map<string, { loaded: number; total: number }>();

    const progress_callback = (info: any) => {
      if (!info) return;
      // If we already verified the model is in Browser Cache Storage, don't display misleading download MB progress
      if (alreadyCached) {
        if (info.status === 'progress') {
          onProgress({ phase: 'loading-cached', percent: 65 });
        }
        return;
      }

      if (info.status === 'progress' && info.file) {
        fileProgress.set(info.file, {
          loaded: info.loaded || 0,
          total: info.total || 0,
        });
        let loadedBytes = 0;
        let totalBytes = 0;
        for (const entry of fileProgress.values()) {
          loadedBytes += entry.loaded;
          totalBytes += entry.total;
        }
        const loadedMB = loadedBytes / (1024 * 1024);
        const totalMB = totalBytes > 0 ? totalBytes / (1024 * 1024) : 44;
        const percent =
          totalBytes > 0 ? Math.min(95, Math.round((loadedBytes / totalBytes) * 100)) : 50;
        onProgress({
          phase: 'loading-model',
          percent,
          loadedMB,
          totalMB,
        });
      }
    };

    const baseAttempts: ModelAttempt[] = [
      { id: 'briaai/RMBG-1.4', dtype: 'fp16' },
      { id: 'briaai/RMBG-1.4', dtype: 'q8' },
      { id: 'Xenova/modnet', dtype: 'q8' },
    ];

    // If a working model+dtype was already cached in a prior session, prioritize it FIRST
    // so zero redundant network probes or fallback downloads occur.
    const attempts: ModelAttempt[] = savedSpec
      ? [
          savedSpec,
          ...baseAttempts.filter(
            (a) => !(a.id === savedSpec.id && a.dtype === savedSpec.dtype)
          ),
        ]
      : baseAttempts;

    let lastErr: unknown = null;
    for (const attempt of attempts) {
      try {
        const model = await AutoModel.from_pretrained(attempt.id, {
          device,
          dtype: attempt.dtype,
          progress_callback,
        });
        const processor = await AutoProcessor.from_pretrained(attempt.id);
        saveModelSpec(attempt);
        cachedTransformers = {
          modelId: attempt.id,
          dtype: attempt.dtype,
          model,
          processor,
          RawImage,
        };
        return cachedTransformers;
      } catch (err) {
        lastErr = err;
        fileProgress.clear();
      }
    }
    throw lastErr || new Error('Unable to initialize local AI segmentation model');
  })();

  try {
    return await cachedTransformersPromise;
  } catch (err) {
    cachedTransformersPromise = null;
    throw err;
  }
}

function tensorToAlphaMaskCanvas(
  tensor: any,
  targetWidth: number,
  targetHeight: number
): HTMLCanvasElement {
  const dims: number[] = Array.isArray(tensor.dims) ? tensor.dims : [1, 1, 1024, 1024];
  const maskH = dims[dims.length - 2] || 1024;
  const maskW = dims[dims.length - 1] || 1024;
  const rawData = tensor.data as Float32Array | Uint8Array | number[];

  let minVal = Infinity;
  let maxVal = -Infinity;
  const totalPixels = maskW * maskH;
  for (let i = 0; i < totalPixels; i++) {
    const v = Number(rawData[i]);
    if (v < minVal) minVal = v;
    if (v > maxVal) maxVal = v;
  }

  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = maskW;
  smallCanvas.height = maskH;
  const smallCtx = smallCanvas.getContext('2d')!;
  const imgData = smallCtx.createImageData(maskW, maskH);
  const dst = imgData.data;

  const needsMinMax = maxVal > 1.05 || minVal < -0.05;
  const range = maxVal - minVal || 1;

  for (let i = 0; i < totalPixels; i++) {
    let val = Number(rawData[i]);
    if (needsMinMax) {
      val = (val - minVal) / range;
    }
    const alpha = Math.max(0, Math.min(255, Math.round(val * 255)));
    const idx = i * 4;
    dst[idx] = 255;
    dst[idx + 1] = 255;
    dst[idx + 2] = 255;
    dst[idx + 3] = alpha;
  }
  smallCtx.putImageData(imgData, 0, 0);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = targetWidth;
  maskCanvas.height = targetHeight;
  const maskCtx = maskCanvas.getContext('2d')!;
  maskCtx.imageSmoothingEnabled = true;
  maskCtx.imageSmoothingQuality = 'high';
  maskCtx.drawImage(smallCanvas, 0, 0, targetWidth, targetHeight);
  return maskCanvas;
}

export function extractAlphaMaskFromCutout(
  cutoutImg: HTMLImageElement,
  targetWidth: number,
  targetHeight: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(cutoutImg, 0, 0, targetWidth, targetHeight);
  const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = 255;
    d[i + 1] = 255;
    d[i + 2] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

async function runRmbgEngine(
  blob: Blob,
  origImg: HTMLImageElement,
  onProgress: (state: Partial<AiProgressState>) => void
): Promise<HTMLCanvasElement> {
  const { model, processor, RawImage } = await getTransformersEngine(onProgress);
  onProgress({ phase: 'inferring', percent: 88 });

  const rawImage = await RawImage.fromBlob(blob);
  const processed = await processor(rawImage);
  const pixelValues = processed.pixel_values ?? processed.input ?? Object.values(processed)[0];
  const result = await model({ input: pixelValues }).catch(async () => model(processed));
  const outTensor = result.output ?? result.alphas ?? result.logits ?? Object.values(result)[0];

  onProgress({ phase: 'inferring', percent: 98 });
  return tensorToAlphaMaskCanvas(outTensor, origImg.naturalWidth, origImg.naturalHeight);
}

let cachedImglyMod: any = null;

async function runImglyEngine(
  blob: Blob,
  origImg: HTMLImageElement,
  onProgress: (state: Partial<AiProgressState>) => void
): Promise<HTMLCanvasElement> {
  const alreadyCached = cachedImglyMod !== null || (await isEngineCachedInBrowser('imgly'));
  onProgress({ phase: alreadyCached ? 'loading-cached' : 'loading-model', percent: 25 });

  if (!cachedImglyMod) {
    cachedImglyMod = await importModule(IMGLY_CDN);
  }
  const removeBackground = cachedImglyMod.removeBackground || cachedImglyMod.default;
  if (typeof removeBackground !== 'function') {
    throw new Error('IMG.LY export missing removeBackground');
  }

  const resultBlob: Blob = await removeBackground(blob, {
    publicPath: IMGLY_DATA_PATH,
    device: 'cpu',
    model: 'isnet_fp16',
    output: { format: 'image/png', quality: 1 },
    progress: (_key: string, current: number, total: number) => {
      if (total > 0) {
        const pct = Math.min(95, Math.max(15, Math.round((current / total) * 100)));
        if (alreadyCached) {
          onProgress({ phase: pct < 80 ? 'loading-cached' : 'inferring', percent: pct });
        } else {
          onProgress({
            phase: pct < 80 ? 'loading-model' : 'inferring',
            percent: pct,
            loadedMB: current / (1024 * 1024),
            totalMB: total / (1024 * 1024),
          });
        }
      }
    },
  });

  const cutoutUrl = URL.createObjectURL(resultBlob);
  try {
    const cutoutImg = await loadImageFromUrl(cutoutUrl);
    return extractAlphaMaskFromCutout(cutoutImg, origImg.naturalWidth, origImg.naturalHeight);
  } finally {
    URL.revokeObjectURL(cutoutUrl);
  }
}

async function runCloudEngine(
  blob: Blob,
  origImg: HTMLImageElement,
  onProgress: (state: Partial<AiProgressState>) => void
): Promise<HTMLCanvasElement> {
  onProgress({ phase: 'loading-model', percent: 25 });
  const mod = await importModule(GRADIO_CDN);
  const Client = mod.Client || mod.client;
  if (!Client) {
    throw new Error('Gradio Client unavailable');
  }

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('Cloud ZeroGPU timeout after 25s')), 25_000)
  );

  const cloudTask = (async () => {
    const app = await Client.connect('not-lain/background-removal');
    onProgress({ phase: 'inferring', percent: 60 });

    let prediction: any;
    try {
      prediction = await app.predict('/png', { f: blob });
    } catch {
      try {
        prediction = await app.predict('/image', { image: blob });
      } catch {
        prediction = await app.predict('/png', [blob]);
      }
    }

    const first = Array.isArray(prediction?.data) ? prediction.data[0] : prediction?.data;
    const resultUrl = typeof first === 'string' ? first : first?.url;
    if (!resultUrl) {
      throw new Error('Invalid Gradio output payload');
    }

    const resBlob = await urlToBlob(resultUrl);
    const cutoutUrl = URL.createObjectURL(resBlob);
    try {
      const cutoutImg = await loadImageFromUrl(cutoutUrl);
      return extractAlphaMaskFromCutout(cutoutImg, origImg.naturalWidth, origImg.naturalHeight);
    } finally {
      URL.revokeObjectURL(cutoutUrl);
    }
  })();

  return Promise.race([cloudTask, timeoutPromise]);
}

export async function processImageBackground(
  imageUrl: string,
  preferredEngine: AiEngineId,
  onProgress: (state: AiProgressState) => void
): Promise<MattingResult> {
  const isCached =
    preferredEngine === 'rmbg' || preferredEngine === 'imgly'
      ? await isEngineCachedInBrowser(preferredEngine)
      : false;

  const report = (partial: Partial<AiProgressState>) => {
    onProgress({
      active: true,
      engine: preferredEngine,
      phase: isCached ? 'loading-cached' : 'loading-model',
      percent: isCached ? 60 : 5,
      ...partial,
    });
  };

  report({ phase: isCached ? 'loading-cached' : 'loading-model', percent: isCached ? 60 : 5 });

  const [origImg, blob] = await Promise.all([loadImageFromUrl(imageUrl), urlToBlob(imageUrl)]);

  if (preferredEngine === 'cloud') {
    try {
      const maskCanvas = await runCloudEngine(blob, origImg, report);
      onProgress({ active: false, engine: 'cloud', phase: 'done', percent: 100 });
      return { originalImage: origImg, maskCanvas, engineUsed: 'cloud' };
    } catch {
      report({ phase: 'fallback', engine: 'rmbg', percent: 20 });
      const maskCanvas = await runRmbgEngine(blob, origImg, report);
      onProgress({ active: false, engine: 'rmbg', phase: 'done', percent: 100 });
      return {
        originalImage: origImg,
        maskCanvas,
        engineUsed: 'rmbg',
        fallbackNotice: 'cloud',
      };
    }
  }

  if (preferredEngine === 'imgly') {
    try {
      const maskCanvas = await runImglyEngine(blob, origImg, report);
      onProgress({ active: false, engine: 'imgly', phase: 'done', percent: 100 });
      return { originalImage: origImg, maskCanvas, engineUsed: 'imgly' };
    } catch {
      report({ phase: 'fallback', engine: 'rmbg', percent: 20 });
      const maskCanvas = await runRmbgEngine(blob, origImg, report);
      onProgress({ active: false, engine: 'rmbg', phase: 'done', percent: 100 });
      return {
        originalImage: origImg,
        maskCanvas,
        engineUsed: 'rmbg',
        fallbackNotice: 'imgly',
      };
    }
  }

  const maskCanvas = await runRmbgEngine(blob, origImg, report);
  onProgress({ active: false, engine: 'rmbg', phase: 'done', percent: 100 });
  return { originalImage: origImg, maskCanvas, engineUsed: 'rmbg' };
}
