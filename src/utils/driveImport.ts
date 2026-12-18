export interface DriveImportProgress {
  loadedBytes: number;
  totalBytes: number | null;
  percent: number | null;
  message: string;
}

export interface DriveImportResult {
  file: File;
  sessionId: string;
}

const DRIVE_HOST_REGEX =
  /^https?:\/\/(drive\.google\.com|docs\.google\.com|drive\.usercontent\.google\.com)\//i;

// 3MB chunks cleanly respect Vercel's 4.5MB Serverless Function payload cap & Cloud Run's 32MB cap
const CHUNK_SIZE_BYTES = 3 * 1024 * 1024;

export function isLikelyGoogleDriveUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  return DRIVE_HOST_REGEX.test(trimmed);
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  const raw = await response.text().catch(() => '');
  if (raw) {
    try {
      const data = JSON.parse(raw) as { error?: string };
      if (data?.error) return data.error;
    } catch {
      if (raw.length < 240 && !raw.trim().startsWith('<')) {
        return raw.trim();
      }
    }
  }
  return fallback;
}

async function fetchChunkWithRetry(
  sessionId: string,
  start: number,
  end: number,
  maxAttempts = 3
): Promise<ArrayBuffer> {
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(
        `/api/drive/chunk/${encodeURIComponent(sessionId)}?start=${start}&end=${end}`
      );
      if (!res.ok) {
        const msg = await readErrorMessage(
          res,
          `Failed to load video chunk (HTTP ${res.status}).`
        );
        throw new Error(msg);
      }
      return await res.arrayBuffer();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Chunk download failed');
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
      }
    }
  }
  throw lastError || new Error('Failed to transfer video chunk from server.');
}

export async function importVideoFromDrive(
  driveUrl: string,
  onProgress?: (progress: DriveImportProgress) => void
): Promise<DriveImportResult> {
  const trimmed = driveUrl.trim();
  if (!isLikelyGoogleDriveUrl(trimmed)) {
    throw new Error(
      'Please paste a valid Google Drive link (e.g. https://drive.google.com/file/d/.../view).'
    );
  }

  onProgress?.({
    loadedBytes: 0,
    totalBytes: null,
    percent: 4,
    message: 'Connecting to Google Drive...',
  });

  // 1. Initialize Google Drive import (stateless ranged session on Vercel, cached on Express)
  const startRes = await fetch('/api/drive/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: trimmed }),
  });

  if (!startRes.ok) {
    const fallback =
      startRes.status === 404
        ? 'Drive import endpoint not found (HTTP 404). Ensure the latest /api routes are deployed.'
        : `Could not start Google Drive import (HTTP ${startRes.status}).`;
    const msg = await readErrorMessage(startRes, fallback);
    throw new Error(msg);
  }

  const startData = (await startRes.json()) as {
    sessionId?: string;
    stateless?: boolean;
    filename?: string;
    mimeType?: string;
    totalBytes?: number;
  };

  const sessionId = startData.sessionId || '';
  if (!sessionId) {
    throw new Error('Server did not return a Drive import session ID.');
  }

  let filename = startData.filename || 'drive_class_video.mp4';
  let mimeType = startData.mimeType || 'video/mp4';
  let totalBytes = startData.totalBytes || 0;
  const isStateless = Boolean(startData.stateless) || sessionId.startsWith('sl.');

  // 2. For stateful Express servers, poll download progress until file is ready on server
  if (!isStateless || totalBytes <= 0) {
    while (true) {
      await new Promise((resolve) => setTimeout(resolve, 650));

      const statusRes = await fetch(`/api/drive/status/${encodeURIComponent(sessionId)}`);
      if (!statusRes.ok) {
        const msg = await readErrorMessage(
          statusRes,
          `Lost Drive import status (HTTP ${statusRes.status}).`
        );
        throw new Error(msg);
      }

      const status = (await statusRes.json()) as {
        status: 'downloading' | 'ready' | 'error';
        filename: string;
        mimeType: string;
        downloadedBytes: number;
        totalBytes: number | null;
        percent: number | null;
        error: string | null;
      };

      if (status.status === 'error') {
        throw new Error(status.error || 'Failed to download video from Google Drive.');
      }

      filename = status.filename || filename;
      mimeType = status.mimeType || mimeType;

      const dlMB = (status.downloadedBytes / (1024 * 1024)).toFixed(1);
      const totalMB =
        status.totalBytes && status.totalBytes > 0
          ? ` / ${(status.totalBytes / (1024 * 1024)).toFixed(1)} MB`
          : ' MB';

      if (status.status === 'ready') {
        totalBytes = status.totalBytes || status.downloadedBytes;
        onProgress?.({
          loadedBytes: totalBytes,
          totalBytes,
          percent: 55,
          message: `Fetched ${dlMB} MB from Drive · Loading into Studio...`,
        });
        break;
      }

      const phase1Pct =
        status.percent !== null ? Math.round(5 + status.percent * 0.5) : null;

      onProgress?.({
        loadedBytes: status.downloadedBytes,
        totalBytes: status.totalBytes,
        percent: phase1Pct,
        message: `Fetching from Google Drive (${dlMB}${totalMB})...`,
      });
    }
  }

  if (totalBytes <= 0) {
    throw new Error('Google Drive returned an empty video file.');
  }

  // 3. Stream into browser in <= 3MB chunks (works reliably on Vercel & Cloud Run)
  const chunks: BlobPart[] = [];
  let offset = 0;
  const pctFloor = isStateless ? 10 : 55;
  const pctSpan = isStateless ? 89 : 44;

  while (offset < totalBytes) {
    const end = Math.min(totalBytes - 1, offset + CHUNK_SIZE_BYTES - 1);
    const chunkBuf = await fetchChunkWithRetry(sessionId, offset, end);
    chunks.push(chunkBuf);
    offset += chunkBuf.byteLength;

    const transferRatio = Math.min(1, offset / totalBytes);
    const overallPct = Math.min(99, Math.round(pctFloor + transferRatio * pctSpan));
    const loadedMB = (offset / (1024 * 1024)).toFixed(1);
    const fullMB = (totalBytes / (1024 * 1024)).toFixed(1);

    onProgress?.({
      loadedBytes: offset,
      totalBytes,
      percent: overallPct,
      message: `${
        isStateless ? 'Streaming from Google Drive' : 'Loading into browser editor'
      } (${loadedMB} / ${fullMB} MB)...`,
    });

    if (chunkBuf.byteLength === 0) break;
  }

  onProgress?.({
    loadedBytes: totalBytes,
    totalBytes,
    percent: 100,
    message: 'Google Drive class video ready!',
  });

  const blob = new Blob(chunks, { type: mimeType });
  const file = new File([blob], filename, { type: mimeType });

  return { file, sessionId };
}
