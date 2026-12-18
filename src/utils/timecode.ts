import type { CaptionLine } from '../types/studio';

export function parseTimecodeToSeconds(input: string): number {
  const clean = input.trim();
  if (!clean) return 0;
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return 0;

  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] || 0;
}

export function formatSecondsToMMSS(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatSecondsToSRT(sec: number): string {
  const safe = Math.max(0, sec);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function formatOffsetShort(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const secs = (safe % 60).toFixed(1);
  return `${String(mins).padStart(2, '0')}:${secs.padStart(4, '0')}`;
}

export function getClipDurationSeconds(
  startTime: string,
  endTime: string,
  maxVideoDurationSec?: number
): { startSec: number; endSec: number; durationSec: number } {
  let startSec = parseTimecodeToSeconds(startTime);
  let endSec = parseTimecodeToSeconds(endTime);

  if (maxVideoDurationSec && maxVideoDurationSec > 1) {
    startSec = Math.min(startSec, Math.max(0, maxVideoDurationSec - 2));
    endSec = Math.min(endSec, maxVideoDurationSec);
  }

  if (endSec <= startSec) {
    endSec = maxVideoDurationSec
      ? Math.min(maxVideoDurationSec, startSec + 30)
      : startSec + 30;
  }

  const durationSec = Math.max(2, endSec - startSec);
  return { startSec, endSec, durationSec };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function buildSRTContent(
  captions: CaptionLine[],
  playbackSpeed = 1,
  captionOffsetSec = 0
): string {
  const safeSpeed = playbackSpeed > 0 ? playbackSpeed : 1;
  return captions
    .filter((c) => c.text.trim().length > 0)
    .map((c, idx) => {
      const start = Math.max(0, (c.startOffsetSec + captionOffsetSec) / safeSpeed);
      const end = Math.max(start + 0.25, (c.endOffsetSec + captionOffsetSec) / safeSpeed);
      return `${idx + 1}\n${formatSecondsToSRT(start)} --> ${formatSecondsToSRT(end)}\n${c.text.trim()}\n`;
    })
    .join('\n');
}

export function rescaleCaptionsToDuration(
  captions: CaptionLine[],
  newDurationSec: number
): CaptionLine[] {
  const valid = captions.filter((c) => c.text.trim().length > 0);
  if (valid.length === 0) return captions;

  const targetDur = Math.max(2, newDurationSec);
  const oldMax = Math.max(...valid.map((c) => c.endOffsetSec), 0.1);

  if (oldMax <= 0.5) {
    const step = targetDur / valid.length;
    return valid.map((c, idx) => ({
      ...c,
      startOffsetSec: Number((idx * step).toFixed(1)),
      endOffsetSec: Number(Math.min(targetDur, (idx + 1) * step).toFixed(1)),
    }));
  }

  const ratio = targetDur / oldMax;
  return valid.map((c) => {
    const start = Number(Math.max(0, c.startOffsetSec * ratio).toFixed(1));
    const end = Number(
      Math.min(targetDur, Math.max(start + 0.5, c.endOffsetSec * ratio)).toFixed(1)
    );
    return {
      ...c,
      startOffsetSec: start,
      endOffsetSec: end,
    };
  });
}
