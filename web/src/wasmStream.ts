// Streams the Relate WASM binary with real byte progress while preserving streaming compilation.
export type DownloadProgressCb = (loadedBytes: number, totalBytes: number) => void;

function resolveTotalBytes(res: Response, fallbackTotal: number): number {
  const encoded = Boolean(res.headers.get('content-encoding'));
  if (encoded && fallbackTotal > 0) return fallbackTotal;
  const len = Number(res.headers.get('content-length') ?? 0);
  return len > 0 ? len : fallbackTotal;
}

function trackResponseStream(res: Response, total: number, onProgress: DownloadProgressCb): Response {
  const body = res.body;
  if (!body) return res;
  let loaded = 0;
  let lastEmit = 0;
  const reader = body.getReader();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        const finalTotal = Math.max(total, loaded);
        onProgress(finalTotal, finalTotal);
        controller.close();
        return;
      }
      loaded += value.byteLength;
      const now = performance.now();
      if (now - lastEmit >= 50 || (total > 0 && loaded >= total)) {
        lastEmit = now;
        onProgress(loaded, Math.max(total, loaded));
      }
      controller.enqueue(value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
  return new Response(stream, {
    status: res.status,
    statusText: res.statusText,
    headers: new Headers({ 'content-type': 'application/wasm' }),
  });
}

export async function compileWasmWithProgress(
  url: string,
  fallbackTotal: number,
  onProgress: DownloadProgressCb
): Promise<WebAssembly.Module | undefined> {
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const total = resolveTotalBytes(res, fallbackTotal);
    onProgress(0, total);
    const tracked = trackResponseStream(res, total, onProgress);
    if (typeof WebAssembly.compileStreaming === 'function') {
      try {
        return await WebAssembly.compileStreaming(tracked);
      } catch {
        // Fallback below if browser/dev server rejects streaming compile
      }
    }
    const retry = await fetch(url);
    if (!retry.ok) return undefined;
    const buf = await retry.arrayBuffer();
    onProgress(buf.byteLength, buf.byteLength);
    return await WebAssembly.compile(buf);
  } catch {
    return undefined;
  }
}
