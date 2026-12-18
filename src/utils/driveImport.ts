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

const CHUNK_SIZE_BYTES = 8 * 1024 * 1024; // 8MB chunks safely avoid proxy response size limits

export function isLikelyGoogleDriveUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  return DRIVE_HOST_REGEX.test(trimmed);
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    try {
      const text = await response.text();
      if (text && text.length < 240 && !text.trim().startsWith('<')) {
        return text.trim();
      }
    } catch {
      // ignore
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

  // 1. Start async server-side fetch from Google Drive
  const startRes = await fetch('/api/drive/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: trimmed }),
  });

  if (!startRes.ok) {
    const msg = await readErrorMessage(
      startRes,
      `Could not start Google Drive import (HTTP ${startRes.status}).`
    );
    throw new Error(msg);
  }

  const { sessionId } = (await startRes.json()) as { sessionId: string };
  if (!sessionId) {
    throw new Error('Server did not return a Drive import session ID.');
  }

  // 2. Poll server download status until Google Drive transfer completes
  let filename = 'drive_class_video.mp4';
  let mimeType = 'video/mp4';
  let totalBytes = 0;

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

    // Scale Phase 1 (Drive -> Server) from 5% to 55%
    const phase1Pct =
      status.percent !== null ? Math.round(5 + status.percent * 0.5) : null;

    onProgress?.({
      loadedBytes: status.downloadedBytes,
      totalBytes: status.totalBytes,
      percent: phase1Pct,
      message: `Fetching from Google Drive (${dlMB}${totalMB})...`,
    });
  }

  if (totalBytes <= 0) {
    throw new Error('Google Drive returned an empty video file.');
  }

  // 3. Stream into browser in <= 8MB chunks (avoids Cloud Run 32MB HTTP/1.1 response limit)
  const chunks: BlobPart[] = [];
  let offset = 0;

  while (offset < totalBytes) {
    const end = Math.min(totalBytes - 1, offset + CHUNK_SIZE_BYTES - 1);
    const chunkBuf = await fetchChunkWithRetry(sessionId, offset, end);
    chunks.push(chunkBuf);
    offset += chunkBuf.byteLength;

    const transferRatio = Math.min(1, offset / totalBytes);
    const overallPct = Math.min(99, Math.round(55 + transferRatio * 44));
    const loadedMB = (offset / (1024 * 1024)).toFixed(1);
    const fullMB = (totalBytes / (1024 * 1024)).toFixed(1);

    onProgress?.({
      loadedBytes: offset,
      totalBytes,
      percent: overallPct,
      message: `Loading into browser editor (${loadedMB} / ${fullMB} MB)...`,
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
