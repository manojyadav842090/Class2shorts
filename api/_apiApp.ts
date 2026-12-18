import express from 'express';
import multer from 'multer';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

if (!process.env.VERCEL) {
  try {
    dotenv.config();
  } catch {
    // ignore in serverless
  }
}

const execFileAsync = promisify(execFile);

const uploadDir = path.join(os.tmpdir(), 'steller-exam-prep-uploads');
try {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
} catch {
  // ignore
}

const upload = multer({
  dest: uploadDir,
  limits: {
    fileSize: 200 * 1024 * 1024,
  },
});

const ALLOWED_EXAMS = new Set([
  'SSC',
  'Banking & Insurance',
  'Railway',
  'UP State Exams',
]);

const MAX_DRIVE_VIDEO_BYTES = 500 * 1024 * 1024;
const MAX_CHUNK_BYTES = 3 * 1024 * 1024; // 3MB safely fits under Vercel's 4.5MB serverless limit & Cloud Run's 32MB cap
const DRIVE_SESSION_TTL_MS = 45 * 60 * 1000;

const driveCacheDir = path.join(os.tmpdir(), 'steller-drive-cache');
try {
  if (!fs.existsSync(driveCacheDir)) {
    fs.mkdirSync(driveCacheDir, { recursive: true });
  }
} catch {
  // ignore
}

interface DriveSessionRecord {
  id: string;
  filePath: string;
  filename: string;
  mimeType: string;
  status: 'downloading' | 'ready' | 'error';
  downloadedBytes: number;
  totalBytes: number | null;
  error?: string;
  createdAt: number;
}

interface StatelessDriveTokenPayload {
  f: string; // fileId
  u: string; // resolved download URL
  c: string; // cookie string
  n: string; // filename
  m: string; // mimeType
  t: number; // totalBytes
  exp: number;
}

const driveSessions = new Map<string, DriveSessionRecord>();
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getDriveTokenSecret(): string {
  return (
    process.env.DRIVE_TOKEN_SECRET ||
    process.env.GEMINI_API_KEY ||
    'class2shorts-steller-stateless-drive-v1'
  );
}

function signStatelessDriveToken(payload: StatelessDriveTokenPayload): string {
  const json = JSON.stringify(payload);
  const b64 = Buffer.from(json, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getDriveTokenSecret())
    .update(b64)
    .digest('base64url');
  return `sl.${b64}.${sig}`;
}

function verifyStatelessDriveToken(token: string): StatelessDriveTokenPayload | null {
  if (!token.startsWith('sl.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, b64, sig] = parts;
  if (!b64 || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getDriveTokenSecret())
    .update(b64)
    .digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  try {
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
      return null;
    }
    const parsed = JSON.parse(
      Buffer.from(b64, 'base64url').toString('utf8')
    ) as StatelessDriveTokenPayload;
    if (!parsed || !parsed.f || !parsed.u || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function encryptSecretUrl(plainUrl: string): string {
  const key = crypto.createHash('sha256').update(getDriveTokenSecret()).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainUrl, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

function decryptSecretUrl(token: string): string | null {
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const key = crypto.createHash('sha256').update(getDriveTokenSecret()).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const out = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    if (!/^https:\/\/generativelanguage\.googleapis\.com\/upload\//i.test(out)) {
      return null;
    }
    return out;
  } catch {
    return null;
  }
}

function getGeminiApiKey(): string {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GEMINI_API_KEY,
    process.env.VITE_GEMINI_API_KEY,
  ];
  const apiKey = candidates
    .map((v) => (v || '').trim())
    .find((v) => v.length > 0 && v !== 'MY_GEMINI_API_KEY');
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is missing in Vercel Environment Variables. Go to Vercel Project → Settings → Environment Variables, add GEMINI_API_KEY (select Production + Preview), and Redeploy.'
    );
  }
  return apiKey;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatDurationMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function parseTimeStringToSeconds(raw: string | undefined): number {
  const clean = String(raw || '').trim();
  if (!clean) return 0;
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function normalizeMimeType(rawMime: string | undefined, originalName: string | undefined): string {
  const ext = (originalName || '').toLowerCase();
  if (ext.endsWith('.mp3')) return 'audio/mp3';
  if (ext.endsWith('.wav')) return 'audio/wav';
  if (ext.endsWith('.m4a') || ext.endsWith('.aac')) return 'audio/aac';
  if (ext.endsWith('.ogg') || ext.endsWith('.opus')) return 'audio/ogg';
  if (ext.endsWith('.mp4')) return 'video/mp4';
  if (ext.endsWith('.webm')) return 'video/webm';
  if (ext.endsWith('.mov')) return 'video/quicktime';
  if (ext.endsWith('.mkv')) return 'video/x-matroska';
  if (rawMime && (rawMime.startsWith('video/') || rawMime.startsWith('audio/'))) {
    return rawMime;
  }
  return 'video/mp4';
}

function buildSystemInstruction(examCategory: string): string {
  return `You are the Chief Viral Content Strategist and Precision Audio-Timeline Editor for "Stellar Exam Prep", an elite Indian Government Exam EdTech platform specializing in SSC (CGL, CHSL, MTS, CPO), Banking & Insurance (IBPS, SBI, RBI, LIC), Railway (RRB NTPC, Group D, ALP), and UP State Exams (UPPSC, UP Police, PET, RO/ARO).

Your job is to analyze a class lecture (via audio/video and/or transcript) for the "${examCategory}" exam track and extract 4 to 5 highest-retention, viral YouTube Shorts segments with FRAME-ACCURATE TIMESTAMPS.

CRITICAL TIMESTAMP ACCURACY RULES (MUST FOLLOW):
1. Listen carefully to the ACTUAL audio timeline from 0 seconds to the exact end of the media. NEVER guess or invent rounded timestamps like 01:00–01:45 or 02:00–03:00 unless the teacher literally starts/ends a sentence at that exact second.
2. Anchor every clip to real spoken speech boundaries:
   - Record the exact first 5–8 words spoken at the moment the clip begins (startAnchorQuote) and the exact second (startTimeSeconds) when the teacher begins speaking that sentence.
   - Record the exact last 5–8 words spoken at the moment the clip concludes (endAnchorQuote) and the exact second (endTimeSeconds) right after the teacher finishes that punchline/answer.
   - Do NOT cut mid-sentence! Start 0.5–1 second before the hook question/statement begins and end 0.5–1 second after the conclusion.
3. Segment Length: Target 30 to 60 seconds per clip (up to 75 seconds if a great trick takes slightly longer, since editors can speed it up to 1.25x–1.5x). If the uploaded video is shorter than 90 seconds, fit all segments strictly within its actual duration. NEVER exceed the video's total duration.
4. High-Retention Selection: Prioritize moments with:
   - 5-second Quant / Math short tricks or mental calculation hacks
   - Reasoning traps where 90% of aspirants make silly mistakes
   - High-yield Static GK / Current Affairs / Polity / Hindi grammar hooks
   - Dramatic exam-hall time-saving methods or previous-year question (PYQ) breakthroughs
5. Catchy Viral Titles (Hinglish/English): Write punchy, scroll-stopping titles tailored for Indian aspirants (max 65 characters).
6. ZERO-DELAY Timed Captions (SRT-style): For each segment, transcribe what is ACTUALLY spoken inside [startTimeSeconds, endTimeSeconds] into crisp, fast-paced subtitle bursts (3 to 6 words per line, 1.5 to 3.0 seconds each). CRITICAL SYNC RULE: Set startOffsetSec to the EXACT tenth of a second (e.g., 0.0, 1.7, 3.4) when the speaker BEGINS pronouncing the first word of that line — NEVER delay startOffsetSec after speech starts. If the speaker starts talking right at the clip start, caption 1 MUST start at 0.0. Every startOffsetSec and endOffsetSec MUST be relative to startTimeSeconds (0.0 to endTimeSeconds - startTimeSeconds) with no overlapping ranges.
7. YouTube Shorts Description & Hashtags: Write an engaging 2–3 line description mentioning "Stellar Exam Prep" with 5–7 targeted Indian exam hashtags.
8. Telegram Channel Post (telegramPost): Write a ready-to-post Telegram message tailored for Indian exam aspirants containing: (a) a punchy 1-line Hinglish/English hook, (b) 1–2 short key takeaway bullets, and (c) a clear CTA like "Full class link below 👇".`;
}

const viralShortsSchema = {
  type: Type.OBJECT,
  properties: {
    lectureSummary: {
      type: Type.STRING,
      description: 'One concise sentence summarizing the core topic covered in this lecture.',
    },
    segments: {
      type: Type.ARRAY,
      description: '4 to 5 high-retention viral YouTube Shorts moments ordered chronologically.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Catchy Hinglish/English viral hook title for the top banner (max 65 chars).',
          },
          categoryTag: {
            type: Type.STRING,
            description: 'Short moment type label, e.g. Quant Short Trick, Reasoning Trap, GK/CA Hook, PYQ Hack.',
          },
          startAnchorQuote: {
            type: Type.STRING,
            description: 'Exact first 5-8 spoken words heard at startTimeSeconds to verify timestamp accuracy.',
          },
          endAnchorQuote: {
            type: Type.STRING,
            description: 'Exact last 5-8 spoken words heard at endTimeSeconds to verify timestamp accuracy.',
          },
          startTimeSeconds: {
            type: Type.INTEGER,
            description: 'Exact integer start second in the source video/audio (e.g. 134 for 02:14).',
          },
          endTimeSeconds: {
            type: Type.INTEGER,
            description: 'Exact integer end second in the source video/audio (e.g. 182 for 03:02).',
          },
          startTime: {
            type: Type.STRING,
            description: 'Exact start timestamp in MM:SS (or HH:MM:SS if >= 1 hour), matching startTimeSeconds.',
          },
          endTime: {
            type: Type.STRING,
            description: 'Exact end timestamp in MM:SS (or HH:MM:SS if >= 1 hour), matching endTimeSeconds.',
          },
          hookRationale: {
            type: Type.STRING,
            description: 'Brief 1-sentence reason why this clip will get high retention with Indian exam aspirants.',
          },
          captions: {
            type: Type.ARRAY,
            description: 'Accurate timed SRT-style caption phrases spoken inside this clip, relative to clip start (0 seconds).',
            items: {
              type: Type.OBJECT,
              properties: {
                startOffsetSec: {
                  type: Type.NUMBER,
                  description: 'Start second relative to clip start (0.0 to clip duration).',
                },
                endOffsetSec: {
                  type: Type.NUMBER,
                  description: 'End second relative to clip start (0.5 to clip duration).',
                },
                text: {
                  type: Type.STRING,
                  description: 'Short, bold subtitle line (max 9 words, Hinglish or English).',
                },
              },
              required: ['startOffsetSec', 'endOffsetSec', 'text'],
            },
          },
          youtubeDescription: {
            type: Type.STRING,
            description: 'Ready-to-post YouTube Shorts description mentioning Stellar Exam Prep.',
          },
          telegramPost: {
            type: Type.STRING,
            description:
              'Ready-to-post Telegram channel message with short hook, key takeaway, and CTA like "Full class link below 👇".',
          },
          hashtags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '5 to 7 relevant hashtags like #SSCCGL, #StellarExamPrep, #Shorts.',
          },
        },
        required: [
          'title',
          'categoryTag',
          'startAnchorQuote',
          'endAnchorQuote',
          'startTimeSeconds',
          'endTimeSeconds',
          'startTime',
          'endTime',
          'hookRationale',
          'captions',
          'youtubeDescription',
          'telegramPost',
          'hashtags',
        ],
      },
    },
  },
  required: ['lectureSummary', 'segments'],
};

const restructureCaptionsSchema = {
  type: Type.OBJECT,
  properties: {
    captions: {
      type: Type.ARRAY,
      description: 'Restructured, tightly synced SRT-style caption lines covering 0.0s to the exact clip duration.',
      items: {
        type: Type.OBJECT,
        properties: {
          startOffsetSec: {
            type: Type.NUMBER,
            description: 'Start second relative to the clip start (0.0 to clip duration).',
          },
          endOffsetSec: {
            type: Type.NUMBER,
            description: 'End second relative to the clip start (must be > startOffsetSec and <= clip duration).',
          },
          text: {
            type: Type.STRING,
            description: 'Short, punchy Hinglish/English subtitle phrase (max 8-9 words).',
          },
        },
        required: ['startOffsetSec', 'endOffsetSec', 'text'],
      },
    },
  },
  required: ['captions'],
};

function cleanupExpiredDriveSessions(): void {
  const now = Date.now();
  for (const [id, session] of driveSessions.entries()) {
    if (now - session.createdAt > DRIVE_SESSION_TTL_MS) {
      driveSessions.delete(id);
      if (fs.existsSync(session.filePath)) {
        try {
          fs.unlinkSync(session.filePath);
        } catch {
          // ignore
        }
      }
    }
  }
}

function getSafeDriveSessionFilePath(sessionId: string): string | null {
  if (!UUID_REGEX.test(sessionId)) return null;
  const resolved = path.resolve(driveCacheDir, `${sessionId}.bin`);
  if (!resolved.startsWith(driveCacheDir + path.sep)) return null;
  return resolved;
}

const ALLOWED_GOOGLE_HOSTS = new Set([
  'drive.google.com',
  'docs.google.com',
  'drive.usercontent.google.com',
]);

function isAllowedGoogleRedirectHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'drive.google.com' ||
    lower === 'docs.google.com' ||
    lower === 'drive.usercontent.google.com' ||
    lower.endsWith('.googleusercontent.com') ||
    lower.endsWith('.googlevideo.com')
  );
}

function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  if (!ALLOWED_GOOGLE_HOSTS.has(parsed.hostname.toLowerCase())) {
    return null;
  }

  // Matches /file/d/<ID>, /file/u/0/d/<ID>, /d/<ID>, or ?id=<ID>
  const pathMatch = parsed.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,80})/);
  const candidate = pathMatch?.[1] || parsed.searchParams.get('id') || '';

  if (/^[a-zA-Z0-9_-]{10,80}$/.test(candidate)) {
    return candidate;
  }
  return null;
}

function sanitizeFilename(rawName: string, fallbackExt = '.mp4'): string {
  const base = rawName
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\.\.+/g, '.')
    .replace(/[\r\n\t]/g, '')
    .trim();
  if (!base) return `drive_class_video${fallbackExt}`;
  return base.slice(0, 140);
}

function extractFilenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = header.match(/filename\*=UTF-8''([^;\r\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/['"]/g, ''));
    } catch {
      return utf8Match[1];
    }
  }
  const simpleMatch = header.match(/filename="?([^";\r\n]+)"?/i);
  if (!simpleMatch?.[1]) return null;
  const rawName = simpleMatch[1];
  // Fetch reads Content-Disposition as Latin-1; recover UTF-8 bytes for Hindi/Unicode titles
  try {
    const decoded = Buffer.from(rawName, 'latin1').toString('utf8');
    if (decoded && !decoded.includes('\uFFFD')) {
      return decoded;
    }
  } catch {
    // fallback to rawName
  }
  return rawName;
}

function mergeCookies(existing: string, setCookieHeaders: string[]): string {
  const jar = new Map<string, string>();
  if (existing) {
    for (const part of existing.split(';')) {
      const idx = part.indexOf('=');
      if (idx > 0) {
        jar.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
      }
    }
  }
  for (const raw of setCookieHeaders) {
    const first = raw.split(';')[0];
    const idx = first.indexOf('=');
    if (idx > 0) {
      jar.set(first.slice(0, idx).trim(), first.slice(idx + 1).trim());
    }
  }
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function getSetCookies(headers: Headers): string[] {
  const anyHeaders = headers as unknown as { getSetCookie?: () => string[] };
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

async function fetchGoogleSafeRedirects(
  initialUrl: string,
  signal: AbortSignal,
  cookieHeader = '',
  rangeHeader?: string
): Promise<{ response: Response; finalUrl: string; cookies: string }> {
  let currentUrl = initialUrl;
  let cookies = cookieHeader;
  const MAX_HOPS = 8;

  for (let hop = 0; hop < MAX_HOPS; hop++) {
    const parsed = new URL(currentUrl);
    if (parsed.protocol !== 'https:' || !isAllowedGoogleRedirectHost(parsed.hostname)) {
      throw new Error('Blocked redirect to non-Google host.');
    }

    const reqHeaders: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    };
    if (cookies) {
      reqHeaders.Cookie = cookies;
    }
    if (rangeHeader) {
      reqHeaders.Range = rangeHeader;
    }

    const res = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal,
      headers: reqHeaders,
    });

    cookies = mergeCookies(cookies, getSetCookies(res.headers));

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        return { response: res, finalUrl: currentUrl, cookies };
      }
      const nextUrl = new URL(location, currentUrl);
      if (nextUrl.hostname.toLowerCase() === 'accounts.google.com') {
        throw new Error('DRIVE_PRIVATE_FILE');
      }
      if (nextUrl.protocol !== 'https:' || !isAllowedGoogleRedirectHost(nextUrl.hostname)) {
        throw new Error('Blocked redirect to unsupported host.');
      }
      currentUrl = nextUrl.toString();
      continue;
    }

    return { response: res, finalUrl: currentUrl, cookies };
  }

  throw new Error('Too many redirects while fetching Google Drive video.');
}

function extractDriveConfirmParams(html: string, fileId: string): URLSearchParams {
  const params = new URLSearchParams();
  params.set('id', fileId);
  params.set('export', 'download');
  params.set('confirm', 't');

  const inputRegex = /<input[^>]+type=["']hidden["'][^>]*>/gi;
  const matches = html.match(inputRegex) || [];
  for (const tag of matches) {
    const nameMatch = tag.match(/name=["']([a-zA-Z0-9_-]+)["']/i);
    const valMatch = tag.match(/value=["']([^"']*)["']/i);
    if (nameMatch?.[1] && valMatch?.[1] !== undefined) {
      const key = nameMatch[1];
      if (['id', 'export', 'confirm', 'uuid', 'at', 'authuser'].includes(key)) {
        params.set(key, valMatch[1]);
      }
    }
  }
  return params;
}

function parseTotalBytesFromHeaders(headers: Headers): number {
  const contentRange = headers.get('content-range') || '';
  const rangeMatch = contentRange.match(/bytes\s+\d+-\d+\/(\d+)/i);
  if (rangeMatch?.[1]) {
    const parsed = Number(rangeMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const lenHeader = headers.get('content-length');
  const len = lenHeader ? Number(lenHeader) : 0;
  return Number.isFinite(len) && len > 0 ? len : 0;
}

async function resolveDriveDownloadTarget(
  fileId: string,
  rangeHeader?: string,
  timeoutMs = 25000
): Promise<{
  response: Response;
  finalUrl: string;
  cookies: string;
  totalBytes: number;
  filename: string;
  mimeType: string;
}> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const primaryUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(
      fileId
    )}&export=download&confirm=t`;

    let result = await fetchGoogleSafeRedirects(
      primaryUrl,
      controller.signal,
      '',
      rangeHeader
    );
    let driveRes = result.response;

    const initialContentType = (driveRes.headers.get('content-type') || '').toLowerCase();
    if (driveRes.ok && initialContentType.includes('text/html')) {
      const html = await driveRes.text();

      if (
        html.includes('ServiceLogin') ||
        html.includes('accounts.google.com') ||
        html.includes('You need access')
      ) {
        throw new Error(
          'This Google Drive file is private. Open it in Google Drive → Share → General access → change to "Anyone with the link" (Viewer), then try again.'
        );
      }

      if (html.includes('Quota exceeded') || html.includes('too many users have viewed')) {
        throw new Error(
          'Google Drive temporarily rate-limited downloads for this file. Please make a copy in Drive or upload the local file directly.'
        );
      }

      const confirmedParams = extractDriveConfirmParams(html, fileId);
      const confirmedUrl = `https://drive.usercontent.google.com/download?${confirmedParams.toString()}`;
      result = await fetchGoogleSafeRedirects(
        confirmedUrl,
        controller.signal,
        result.cookies,
        rangeHeader
      );
      driveRes = result.response;
    }

    if (driveRes.status === 404) {
      throw new Error(
        'Google Drive file not found. Please check that the link is correct and the file has not been deleted.'
      );
    }

    if (driveRes.status === 401 || driveRes.status === 403) {
      throw new Error(
        'Cannot access this Google Drive file. Make sure sharing is set to "Anyone with the link" (Viewer).'
      );
    }

    if (!driveRes.ok) {
      throw new Error(
        `Google Drive returned status ${driveRes.status}. Please check file sharing permissions and try again.`
      );
    }

    const finalContentType = (driveRes.headers.get('content-type') || 'video/mp4').toLowerCase();
    if (finalContentType.includes('text/html')) {
      throw new Error(
        'Google Drive did not return a downloadable video file. Ensure the link points directly to a video shared as "Anyone with the link".'
      );
    }

    const totalBytes = parseTotalBytesFromHeaders(driveRes.headers);
    const dispositionName = extractFilenameFromDisposition(
      driveRes.headers.get('content-disposition')
    );
    const filename = sanitizeFilename(dispositionName || `drive_class_${fileId.slice(0, 8)}.mp4`);
    const mimeType =
      finalContentType.startsWith('video/') || finalContentType.startsWith('audio/')
        ? finalContentType.split(';')[0]
        : normalizeMimeType(finalContentType, filename);

    return {
      response: driveRes,
      finalUrl: result.finalUrl,
      cookies: result.cookies,
      totalBytes,
      filename,
      mimeType,
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'DRIVE_PRIVATE_FILE') {
      throw new Error(
        'This Google Drive link requires sign-in. Set sharing to "Anyone with the link" (Viewer) in Google Drive and try again.'
      );
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Google Drive timed out while connecting. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function downloadDriveFileToSession(
  session: DriveSessionRecord,
  fileId: string
): Promise<void> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5 * 60 * 1000);

  try {
    const resolved = await resolveDriveDownloadTarget(fileId, undefined, 5 * 60 * 1000);
    const driveRes = resolved.response;

    if (!driveRes.body) {
      session.status = 'error';
      session.error = 'Google Drive did not return a video stream.';
      return;
    }

    if (resolved.totalBytes > MAX_DRIVE_VIDEO_BYTES) {
      session.status = 'error';
      session.error =
        'This Google Drive file exceeds the 500 MB direct import limit. For multi-GB recordings, download locally and use "Upload File".';
      return;
    }

    session.filename = resolved.filename;
    session.mimeType = resolved.mimeType;
    session.totalBytes = resolved.totalBytes > 0 ? resolved.totalBytes : null;

    const writeStream = fs.createWriteStream(session.filePath);
    const reader = driveRes.body.getReader();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;

        session.downloadedBytes += value.byteLength;
        if (session.downloadedBytes > MAX_DRIVE_VIDEO_BYTES) {
          reader.cancel().catch(() => {});
          writeStream.destroy();
          if (fs.existsSync(session.filePath)) fs.unlinkSync(session.filePath);
          session.status = 'error';
          session.error = 'Google Drive video exceeded the 500 MB import limit.';
          return;
        }

        if (!writeStream.write(Buffer.from(value))) {
          await new Promise<void>((resolve) => writeStream.once('drain', resolve));
        }
      }

      await new Promise<void>((resolve, reject) => {
        writeStream.end(() => resolve());
        writeStream.on('error', reject);
      });

      if (session.downloadedBytes === 0) {
        session.status = 'error';
        session.error = 'Google Drive returned an empty file. Please verify the share link.';
        return;
      }

      session.totalBytes = session.downloadedBytes;
      session.status = 'ready';
    } catch (streamErr) {
      reader.cancel().catch(() => {});
      writeStream.destroy();
      if (fs.existsSync(session.filePath)) {
        try {
          fs.unlinkSync(session.filePath);
        } catch {
          // ignore
        }
      }
      throw streamErr;
    }
  } catch (err: unknown) {
    session.status = 'error';
    session.error =
      err instanceof Error ? err.message : 'Failed to download video from Google Drive.';
  } finally {
    clearTimeout(timeoutId);
  }
}

export function createApiApp(): express.Express {
  const app = express();

  // Prevent Express body-parser from stalling if an upstream serverless runtime already parsed req.body
  app.use((req, _res, next) => {
    const anyReq = req as unknown as { _body?: boolean; body?: unknown };
    if (anyReq.body !== undefined && anyReq.body !== null && typeof anyReq.body === 'object') {
      anyReq._body = true;
    }
    next();
  });

  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-express',
    });
  });

  // Initiate an encrypted Gemini Resumable Upload session (keeps GEMINI_API_KEY strictly on server & bypasses Vercel 4.5MB limit via 3MB chunks)
  app.post('/api/gemini-upload/start', async (req, res) => {
    try {
      const apiKey = getGeminiApiKey();
      const mimeType = normalizeMimeType(
        typeof req.body?.mimeType === 'string' ? req.body.mimeType : undefined,
        typeof req.body?.displayName === 'string' ? req.body.displayName : 'lecture.mp3'
      );
      const sizeBytes = Number(req.body?.sizeBytes || 0);
      const displayName = String(req.body?.displayName || 'lecture_media').slice(0, 120);

      if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
        return res.status(400).json({ error: 'Invalid media size for Gemini upload.' });
      }

      const initRes = await fetch(
        `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: {
            'X-Goog-Upload-Protocol': 'resumable',
            'X-Goog-Upload-Command': 'start',
            'X-Goog-Upload-Header-Content-Length': String(Math.round(sizeBytes)),
            'X-Goog-Upload-Header-Content-Type': mimeType,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            file: {
              display_name: displayName,
            },
          }),
        }
      );

      const uploadUrl = initRes.headers.get('x-goog-upload-url');
      if (!initRes.ok || !uploadUrl) {
        const errBody = await initRes.text().catch(() => '');
        return res.status(502).json({
          error:
            errBody && errBody.length < 300
              ? errBody
              : 'Could not initialize Gemini media upload session.',
        });
      }

      const uploadToken = encryptSecretUrl(uploadUrl);
      return res.json({ uploadToken, mimeType });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to initialize Gemini upload.';
      return res.status(500).json({ error: message });
    }
  });

  // Forward <= 3MB chunk from browser -> Gemini Resumable Upload session
  app.post('/api/gemini-upload/chunk', upload.single('chunk'), async (req, res) => {
    const tempChunkPath = req.file?.path;
    try {
      const uploadToken = String(req.body?.uploadToken || '').trim();
      const uploadUrl = decryptSecretUrl(uploadToken);
      if (!uploadUrl) {
        return res.status(400).json({ error: 'Invalid or expired Gemini upload session.' });
      }
      if (!tempChunkPath || !fs.existsSync(tempChunkPath)) {
        return res.status(400).json({ error: 'Missing media chunk data.' });
      }

      const offsetRaw = Number(req.body?.offset || 0);
      const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? Math.floor(offsetRaw) : 0;
      const isFinal = String(req.body?.isFinal || '') === 'true';
      const mimeType = String(req.body?.mimeType || 'audio/mp3').trim();
      const chunkBytes = fs.readFileSync(tempChunkPath);

      const googleRes = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'X-Goog-Upload-Offset': String(offset),
          'X-Goog-Upload-Command': isFinal ? 'upload, finalize' : 'upload',
          'Content-Type': mimeType,
        },
        body: chunkBytes,
      });

      if (!googleRes.ok) {
        const errText = await googleRes.text().catch(() => '');
        return res.status(502).json({
          error:
            errText && errText.length < 300
              ? errText
              : `Gemini upload chunk failed (HTTP ${googleRes.status}).`,
        });
      }

      if (isFinal) {
        const result = (await googleRes.json()) as {
          file?: { uri?: string; mimeType?: string; name?: string };
        };
        return res.json({ done: true, file: result.file || null });
      }

      return res.json({ done: false });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to upload media chunk to Gemini.';
      return res.status(500).json({ error: message });
    } finally {
      if (tempChunkPath && fs.existsSync(tempChunkPath)) {
        try {
          fs.unlinkSync(tempChunkPath);
        } catch {
          // ignore
        }
      }
    }
  });

  // Google Drive Import Step 1: Stateless ranged probe on Vercel; background disk cache on Express
  app.post('/api/drive/start', async (req, res) => {
    cleanupExpiredDriveSessions();
    const driveUrl = String(req.body?.url || '').trim();
    const fileId = extractGoogleDriveFileId(driveUrl);

    if (!fileId) {
      return res.status(400).json({
        error:
          'Invalid Google Drive link. Please paste a valid Google Drive file URL (e.g. https://drive.google.com/file/d/.../view).',
      });
    }

    const useStateless = Boolean(process.env.VERCEL) || Boolean(req.body?.stateless);

    if (useStateless) {
      try {
        const resolved = await resolveDriveDownloadTarget(fileId, 'bytes=0-1', 25000);
        try {
          await resolved.response.body?.cancel();
        } catch {
          // ignore
        }

        if (resolved.totalBytes <= 0) {
          return res.status(400).json({
            error:
              'Google Drive did not expose the file size for range streaming. Please ensure the link is a downloadable video shared as "Anyone with the link" or upload the MP4 directly.',
          });
        }

        if (resolved.totalBytes > MAX_DRIVE_VIDEO_BYTES) {
          return res.status(400).json({
            error:
              'This Google Drive file exceeds the 500 MB direct import limit. For multi-GB recordings, download locally and use "Upload File".',
          });
        }

        const sessionId = signStatelessDriveToken({
          f: fileId,
          u: resolved.finalUrl,
          c: resolved.cookies,
          n: resolved.filename,
          m: resolved.mimeType,
          t: resolved.totalBytes,
          exp: Date.now() + 2 * 60 * 60 * 1000,
        });

        return res.json({
          sessionId,
          stateless: true,
          filename: resolved.filename,
          mimeType: resolved.mimeType,
          totalBytes: resolved.totalBytes,
        });
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Could not connect to Google Drive.';
        return res.status(400).json({ error: message });
      }
    }

    const sessionId = crypto.randomUUID();
    const filePath = getSafeDriveSessionFilePath(sessionId);
    if (!filePath) {
      return res.status(500).json({ error: 'Could not initialize Drive import session.' });
    }

    const session: DriveSessionRecord = {
      id: sessionId,
      filePath,
      filename: `drive_class_${fileId.slice(0, 8)}.mp4`,
      mimeType: 'video/mp4',
      status: 'downloading',
      downloadedBytes: 0,
      totalBytes: null,
      createdAt: Date.now(),
    };

    driveSessions.set(sessionId, session);
    void downloadDriveFileToSession(session, fileId);

    return res.json({ sessionId, stateless: false });
  });

  // Google Drive Step 2: Poll server-side download status
  app.get('/api/drive/status/:sessionId', (req, res) => {
    const sessionId = String(req.params.sessionId || '');
    if (sessionId.startsWith('sl.')) {
      const tokenPayload = verifyStatelessDriveToken(sessionId);
      if (!tokenPayload) {
        return res.status(404).json({ error: 'Drive import session expired. Please paste the link again.' });
      }
      return res.json({
        sessionId,
        status: 'ready',
        filename: tokenPayload.n,
        mimeType: tokenPayload.m,
        downloadedBytes: tokenPayload.t,
        totalBytes: tokenPayload.t,
        percent: 100,
        error: null,
      });
    }

    if (!UUID_REGEX.test(sessionId)) {
      return res.status(400).json({ error: 'Invalid Drive session ID.' });
    }
    const session = driveSessions.get(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Drive import session expired. Please paste the link again.' });
    }

    const percent =
      session.totalBytes && session.totalBytes > 0
        ? Math.min(100, Math.round((session.downloadedBytes / session.totalBytes) * 100))
        : null;

    return res.json({
      sessionId: session.id,
      status: session.status,
      filename: session.filename,
      mimeType: session.mimeType,
      downloadedBytes: session.downloadedBytes,
      totalBytes: session.totalBytes,
      percent,
      error: session.error || null,
    });
  });

  // Google Drive Step 3: Stream <= 3MB chunks to browser
  app.get('/api/drive/chunk/:sessionId', async (req, res) => {
    const sessionId = String(req.params.sessionId || '');

    if (sessionId.startsWith('sl.')) {
      const tokenPayload = verifyStatelessDriveToken(sessionId);
      if (!tokenPayload) {
        return res.status(404).json({ error: 'Drive import session expired. Please paste the link again.' });
      }

      const totalSize = tokenPayload.t;
      const startRaw = Number(req.query.start ?? 0);
      const start = Number.isFinite(startRaw) && startRaw >= 0 ? Math.floor(startRaw) : 0;
      if (start >= totalSize) {
        return res.status(416).json({ error: 'Requested byte range out of bounds.' });
      }

      const requestedEndRaw =
        req.query.end !== undefined ? Number(req.query.end) : start + MAX_CHUNK_BYTES - 1;
      const requestedEnd = Number.isFinite(requestedEndRaw)
        ? Math.floor(requestedEndRaw)
        : start + MAX_CHUNK_BYTES - 1;
      const end = Math.min(totalSize - 1, Math.min(requestedEnd, start + MAX_CHUNK_BYTES - 1));
      const rangeStr = `bytes=${start}-${end}`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      try {
        let driveAttempt = await fetchGoogleSafeRedirects(
          tokenPayload.u,
          controller.signal,
          tokenPayload.c,
          rangeStr
        );

        const ct = (driveAttempt.response.headers.get('content-type') || '').toLowerCase();
        if (!driveAttempt.response.ok || ct.includes('text/html')) {
          try {
            await driveAttempt.response.body?.cancel();
          } catch {
            // ignore
          }
          const refreshed = await resolveDriveDownloadTarget(tokenPayload.f, rangeStr, 25000);
          driveAttempt = {
            response: refreshed.response,
            finalUrl: refreshed.finalUrl,
            cookies: refreshed.cookies,
          };
        }

        const driveRes = driveAttempt.response;
        if (!driveRes.ok) {
          return res.status(502).json({
            error: `Google Drive returned status ${driveRes.status} for chunk.`,
          });
        }

        const arrayBuf = await driveRes.arrayBuffer();
        let buffer = Buffer.from(arrayBuf);

        if (driveRes.status === 200 && buffer.length > end - start + 1) {
          buffer = buffer.subarray(start, end + 1);
        }

        const actualEnd = start + buffer.length - 1;
        res.status(206);
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('Content-Range', `bytes ${start}-${actualEnd}/${totalSize}`);
        res.setHeader('Accept-Ranges', 'bytes');
        return res.send(buffer);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Error streaming video chunk from Google Drive.';
        return res.status(502).json({ error: message });
      } finally {
        clearTimeout(timeoutId);
      }
    }

    const safePath = getSafeDriveSessionFilePath(sessionId);
    if (!safePath) {
      return res.status(400).json({ error: 'Invalid Drive session ID.' });
    }

    const session = driveSessions.get(sessionId);
    if (!session || session.status !== 'ready' || !fs.existsSync(safePath)) {
      return res.status(404).json({ error: 'Imported Drive video is not ready or has expired.' });
    }

    const totalSize = fs.statSync(safePath).size;
    const startRaw = Number(req.query.start ?? 0);
    const start = Number.isFinite(startRaw) && startRaw >= 0 ? Math.floor(startRaw) : 0;

    if (start >= totalSize) {
      return res.status(416).json({ error: 'Requested byte range out of bounds.' });
    }

    const requestedEndRaw = req.query.end !== undefined ? Number(req.query.end) : start + MAX_CHUNK_BYTES - 1;
    const requestedEnd = Number.isFinite(requestedEndRaw) ? Math.floor(requestedEndRaw) : start + MAX_CHUNK_BYTES - 1;
    const end = Math.min(totalSize - 1, Math.min(requestedEnd, start + MAX_CHUNK_BYTES - 1));
    const chunkLength = end - start + 1;

    res.status(206);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', String(chunkLength));
    res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
    res.setHeader('Accept-Ranges', 'bytes');

    const stream = fs.createReadStream(safePath, { start, end });
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Error reading imported video chunk.' });
      } else {
        res.end();
      }
    });
    return stream.pipe(res);
  });

  app.post('/api/analyze-class', upload.single('media'), async (req, res) => {
    const tempFilePath = req.file?.path;
    let uploadedGeminiFileName: string | null = null;
    let clientUploadedGeminiFileName: string | null = null;
    let ai: GoogleGenAI | null = null;

    try {
      const rawCategory = String(req.body?.examCategory || 'SSC').trim();
      const examCategory = ALLOWED_EXAMS.has(rawCategory) ? rawCategory : 'SSC';
      const transcript = String(req.body?.transcript || '').trim();
      const driveSessionId = String(req.body?.driveSessionId || '').trim();
      const geminiFileUri = String(req.body?.geminiFileUri || '').trim();
      const geminiFileMimeType = String(req.body?.geminiFileMimeType || '').trim();
      const geminiFileName = String(req.body?.geminiFileName || '').trim();
      const durationSecRaw = Number(req.body?.videoDurationSec || 0);
      const videoDurationSec = Number.isFinite(durationSecRaw) && durationSecRaw > 0 ? durationSecRaw : 0;

      let mediaPath: string | undefined = tempFilePath;
      let mediaMime: string | undefined = req.file
        ? normalizeMimeType(req.file.mimetype, req.file.originalname)
        : undefined;

      if (!mediaPath && driveSessionId && !driveSessionId.startsWith('sl.')) {
        const safePath = getSafeDriveSessionFilePath(driveSessionId);
        const driveSession = safePath ? driveSessions.get(driveSessionId) : undefined;
        if (safePath && driveSession && driveSession.status === 'ready' && fs.existsSync(safePath)) {
          mediaPath = safePath;
          mediaMime = driveSession.mimeType || normalizeMimeType(undefined, driveSession.filename);
        }
      }

      if (!transcript && !mediaPath && !geminiFileUri) {
        return res.status(400).json({
          error: 'Please upload a class video/audio file, import a Google Drive link, or paste a lecture transcript to analyze.',
        });
      }

      ai = getGeminiClient();
      const parts: Array<Record<string, unknown>> = [];

      if (geminiFileUri && /^https:\/\/generativelanguage\.googleapis\.com\//i.test(geminiFileUri)) {
        if (geminiFileName) {
          clientUploadedGeminiFileName = geminiFileName;
          let activeFile = await ai.files.get({ name: geminiFileName });
          let attempts = 0;
          while (activeFile.state === 'PROCESSING' && attempts < 45) {
            await new Promise((resolve) => setTimeout(resolve, 2000));
            activeFile = await ai.files.get({ name: geminiFileName });
            attempts += 1;
          }
          if (activeFile.state === 'FAILED') {
            throw new Error('Gemini could not process this media file format. Try MP4 or paste a transcript.');
          }
        }
        parts.push({
          fileData: {
            fileUri: geminiFileUri,
            mimeType: geminiFileMimeType || 'audio/mp3',
          },
        });
      } else if (mediaPath && mediaMime) {
        const fileStats = fs.statSync(mediaPath);
        const INLINE_LIMIT_BYTES = 16 * 1024 * 1024;

        if (fileStats.size <= INLINE_LIMIT_BYTES) {
          const base64Data = fs.readFileSync(mediaPath).toString('base64');
          parts.push({
            inlineData: {
              mimeType: mediaMime,
              data: base64Data,
            },
          });
        } else {
          const uploadedFile = await ai.files.upload({
            file: mediaPath,
            config: { mimeType: mediaMime },
          });

          if (!uploadedFile.name) {
            throw new Error('Failed to upload class media to Gemini Files API.');
          }
          uploadedGeminiFileName = uploadedFile.name;

          let fileState = uploadedFile.state;
          let attempts = 0;
          let activeFile = uploadedFile;
          while (fileState === 'PROCESSING' && attempts < 60) {
            await new Promise((resolve) => setTimeout(resolve, 2500));
            activeFile = await ai.files.get({ name: uploadedGeminiFileName });
            fileState = activeFile.state;
            attempts += 1;
          }

          if (fileState === 'FAILED') {
            throw new Error('Gemini could not process this media file format. Try MP4 or paste a transcript.');
          }

          parts.push({
            fileData: {
              fileUri: activeFile.uri,
              mimeType: activeFile.mimeType || mediaMime,
            },
          });
        }
      }

      const durationNote =
        videoDurationSec > 0
          ? `The uploaded source lecture video is exactly ${formatDurationMMSS(videoDurationSec)} (${Math.round(videoDurationSec)} seconds) long. Every startTime and endTime MUST stay strictly within 00:00 and ${formatDurationMMSS(videoDurationSec)}.${
              videoDurationSec < 120
                ? ' Because this is a short sample lecture clip, create 4 distinct high-impact segments (15–45 seconds each, overlapping slightly if needed) covering every key teaching beat within the video duration.'
                : ' Return 4 to 5 non-overlapping 30–60 second segments.'
            }`
          : 'Return 4 to 5 high-retention 30–60 second segments with realistic timestamps matching the transcript.';

      const userPrompt = [
        `Exam Target Category: ${examCategory}`,
        durationNote,
        transcript
          ? `Lecture Transcript / Notes:\n"""\n${transcript.slice(0, 60000)}\n"""`
          : 'Analyze the attached class lecture audio/video directly and transcribe accurate timed Hinglish/English captions for each viral Short segment.',
        'Generate the 4 to 5 best YouTube Shorts segments now.',
      ].join('\n\n');

      parts.push({ text: userPrompt });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: parts as never },
        config: {
          systemInstruction: buildSystemInstruction(examCategory),
          responseMimeType: 'application/json',
          responseSchema: viralShortsSchema,
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response. Please try again.');
      }

      const parsed = JSON.parse(rawText) as {
        lectureSummary?: string;
        segments?: Array<{
          title: string;
          categoryTag: string;
          startTimeSeconds?: number;
          endTimeSeconds?: number;
          startTime: string;
          endTime: string;
          hookRationale: string;
          captions: Array<{
            startOffsetSec: number;
            endOffsetSec: number;
            text: string;
          }>;
          youtubeDescription: string;
          telegramPost?: string;
          hashtags: string[];
        }>;
      };

      const segments = (parsed.segments || []).slice(0, 5).map((seg, idx) => {
        const parsedStartStr = parseTimeStringToSeconds(seg.startTime);
        const parsedEndStr = parseTimeStringToSeconds(seg.endTime);
        let startSec =
          Number.isFinite(seg.startTimeSeconds) && Number(seg.startTimeSeconds) >= 0
            ? Math.round(Number(seg.startTimeSeconds))
            : parsedStartStr;
        let endSec =
          Number.isFinite(seg.endTimeSeconds) && Number(seg.endTimeSeconds) > 0
            ? Math.round(Number(seg.endTimeSeconds))
            : parsedEndStr;

        if (videoDurationSec > 2) {
          startSec = Math.max(0, Math.min(startSec, Math.floor(videoDurationSec - 2)));
          endSec = Math.max(startSec + 2, Math.min(endSec, Math.floor(videoDurationSec)));
        } else if (endSec <= startSec) {
          endSec = startSec + 45;
        }

        const clipDur = Math.max(2, endSec - startSec);
        const rawCaptions = Array.isArray(seg.captions) ? seg.captions : [];
        const normalizedCaptions = rawCaptions
          .filter((c) => String(c.text || '').trim().length > 0)
          .map((cap, cIdx) => {
            const rawS = Number(cap.startOffsetSec) || 0;
            const isAbsolute = rawS >= startSec && rawS <= endSec && startSec > 5;
            const s = Math.max(0, Math.min(clipDur - 0.5, isAbsolute ? rawS - startSec : rawS));
            const rawE = Number(cap.endOffsetSec) || s + 3;
            const e = Math.max(
              s + 0.5,
              Math.min(clipDur, isAbsolute ? rawE - startSec : rawE)
            );
            return {
              id: `cap-${idx}-${cIdx}-${Date.now()}`,
              startOffsetSec: Number(s.toFixed(1)),
              endOffsetSec: Number(e.toFixed(1)),
              text: String(cap.text || '').trim(),
            };
          })
          .sort((a, b) => a.startOffsetSec - b.startOffsetSec);

        return {
          id: `short-${Date.now()}-${idx + 1}`,
          title: String(seg.title || `Viral Exam Trick #${idx + 1}`).trim(),
          categoryTag: String(seg.categoryTag || 'Exam Shortcut').trim(),
          startTime: formatDurationMMSS(startSec),
          endTime: formatDurationMMSS(endSec),
          hookRationale: String(seg.hookRationale || '').trim(),
          playbackSpeed: 1 as const,
          captions: normalizedCaptions,
          youtubeDescription: String(seg.youtubeDescription || '').trim(),
          telegramPost:
            String(seg.telegramPost || '').trim() ||
            `🔥 ${String(seg.title || `Viral ${examCategory} Trick`).trim()}\n\n✅ Key Takeaway: ${String(
              seg.hookRationale || `High-yield ${examCategory} shortcut covered in this clip.`
            ).trim()}\n\n📺 Full class link below 👇`,
          hashtags: Array.isArray(seg.hashtags)
            ? seg.hashtags
                .map((tag) => {
                  const clean = String(tag || '').trim().replace(/\s+/g, '');
                  return clean.startsWith('#') ? clean : `#${clean}`;
                })
                .filter((t) => t.length > 1)
            : [`#${examCategory.replace(/[^A-Za-z0-9]/g, '')}`, '#StellarExamPrep', '#Shorts'],
        };
      });

      return res.json({
        lectureSummary: parsed.lectureSummary || `Analyzed ${examCategory} lecture for high-retention Shorts.`,
        examCategory,
        segments,
      });
    } catch (err: unknown) {
      console.error('[analyze-class] Error:', err);
      const message =
        err instanceof Error ? err.message : 'Unexpected error while analyzing the class lecture.';

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        return res.status(403).json({
          error:
            'Gemini API key was rejected. Please verify your GEMINI_API_KEY in Vercel Settings > Environment Variables (or AI Studio Secrets).',
        });
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        return res.status(429).json({
          error:
            'Gemini API rate limit reached. Please wait a moment and try again.',
        });
      }
      return res.status(500).json({ error: message });
    } finally {
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch {
          // ignore
        }
      }
      const remoteNameToDelete = uploadedGeminiFileName || clientUploadedGeminiFileName;
      if (remoteNameToDelete && ai) {
        try {
          await ai.files.delete({ name: remoteNameToDelete });
        } catch {
          // ignore
        }
      }
    }
  });

  app.post('/api/restructure-captions', upload.single('clipAudio'), async (req, res) => {
    const tempAudioPath = req.file?.path;
    let tempSlicedDriveAudio: string | null = null;
    try {
      const rawCategory = String(req.body?.examCategory || 'SSC').trim();
      const examCategory = ALLOWED_EXAMS.has(rawCategory) ? rawCategory : 'SSC';
      const startTime = String(req.body?.startTime || '00:00').trim();
      const endTime = String(req.body?.endTime || '00:45').trim();
      const durationSecRaw = Number(req.body?.durationSec || 30);
      const durationSec = Math.max(2, Math.min(300, Number.isFinite(durationSecRaw) ? durationSecRaw : 30));
      const startSecRaw = Number(req.body?.startSec);
      const startSec =
        Number.isFinite(startSecRaw) && startSecRaw >= 0
          ? startSecRaw
          : parseTimeStringToSeconds(startTime);
      const clipTitle = String(req.body?.title || '').trim();
      const transcript = String(req.body?.transcript || '').trim();
      const existingCaptionsRaw = String(req.body?.existingCaptions || '').trim();
      const driveSessionId = String(req.body?.driveSessionId || '').trim();
      const bodyBase64Audio =
        typeof req.body?.base64Audio === 'string' ? req.body.base64Audio.trim() : '';
      const bodyAudioMime = normalizeMimeType(
        typeof req.body?.audioMimeType === 'string' ? req.body.audioMimeType : 'audio/mp3',
        'clip_sync.mp3'
      );

      const ai = getGeminiClient();
      const parts: Array<Record<string, unknown>> = [];
      let hasAttachedAudio = false;

      if (req.file && tempAudioPath && fs.existsSync(tempAudioPath)) {
        const stats = fs.statSync(tempAudioPath);
        if (stats.size >= 128) {
          const mimeType = normalizeMimeType(req.file.mimetype, req.file.originalname);
          const base64Audio = fs.readFileSync(tempAudioPath).toString('base64');
          parts.push({
            inlineData: {
              mimeType,
              data: base64Audio,
            },
          });
          hasAttachedAudio = true;
        }
      } else if (bodyBase64Audio.length >= 128) {
        parts.push({
          inlineData: {
            mimeType: bodyAudioMime,
            data: bodyBase64Audio,
          },
        });
        hasAttachedAudio = true;
      } else if (driveSessionId && !driveSessionId.startsWith('sl.')) {
        const safePath = getSafeDriveSessionFilePath(driveSessionId);
        const driveSession = safePath ? driveSessions.get(driveSessionId) : undefined;
        if (safePath && driveSession && driveSession.status === 'ready' && fs.existsSync(safePath)) {
          try {
            const sliceOutPath = path.join(uploadDir, `drive_sync_${crypto.randomUUID()}.mp3`);
            const safeSliceDur = Math.min(180, durationSec);
            await execFileAsync('ffmpeg', [
              '-y',
              '-ss',
              startSec.toFixed(2),
              '-i',
              safePath,
              '-t',
              safeSliceDur.toFixed(2),
              '-vn',
              '-af',
              'asetpts=PTS-STARTPTS',
              '-ac',
              '1',
              '-ar',
              '16000',
              '-b:a',
              '24k',
              sliceOutPath,
            ]);
            tempSlicedDriveAudio = sliceOutPath;
            if (fs.existsSync(sliceOutPath) && fs.statSync(sliceOutPath).size >= 128) {
              const base64Audio = fs.readFileSync(sliceOutPath).toString('base64');
              parts.push({
                inlineData: {
                  mimeType: 'audio/mp3',
                  data: base64Audio,
                },
              });
              hasAttachedAudio = true;
            }
          } catch (sliceErr) {
            console.warn('[restructure-captions] Native Drive audio slice skipped:', sliceErr);
          }
        }
      }

      const promptLines = [
        `Target Exam: ${examCategory}`,
        `Clip Title: ${clipTitle || 'Exam Short'}`,
        `Edited Time Range in Lecture: ${startTime} to ${endTime} (Exact clip duration: ${durationSec.toFixed(1)} seconds).`,
      ];

      if (hasAttachedAudio) {
        promptLines.push(
          `The attached audio is the EXACT ${durationSec.toFixed(1)}-second slice from ${startTime} to ${endTime} (starting precisely at 0.0s). Transcribe EVERY spoken phrase from 0.0 seconds to ${durationSec.toFixed(1)} seconds into tight, fast-paced Hinglish/English YouTube Shorts captions (3 to 6 words per line, 1.5–3.0 seconds each).\n\nCRITICAL SPEECH-ONSET SYNC RULES:\n- Set startOffsetSec to the EXACT 0.1-second moment the speaker BEGINS pronouncing the first word of that phrase (zero delay!).\n- If the speaker is already talking at the beginning of the audio, the first caption MUST start at 0.0.\n- End each caption right when the speaker finishes that phrase (before the next phrase begins, with zero overlaps).\n- Keep all timings strictly within [0.0, ${durationSec.toFixed(1)}].`
        );
      } else if (transcript) {
        promptLines.push(
          `Using the lecture transcript below, extract and restructure the spoken content corresponding to ${startTime} – ${endTime} into tightly timed 3–6 word captions spanning 0.0 seconds to ${durationSec.toFixed(1)} seconds (starting immediately at 0.0s with zero lag):\n"""\n${transcript.slice(0, 40000)}\n"""`
        );
      } else if (existingCaptionsRaw) {
        promptLines.push(
          `Restructure and re-time the following draft captions cleanly across 0.0 seconds to ${durationSec.toFixed(1)} seconds (3–6 words per line, starting at 0.0s with exact pacing):\n${existingCaptionsRaw}`
        );
      } else {
        return res.status(400).json({
          error: 'No clip audio, transcript, or existing captions available to restructure.',
        });
      }

      parts.push({ text: promptLines.join('\n\n') });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { parts: parts as never },
        config: {
          systemInstruction:
            'You are a frame-accurate Hinglish/English speech-to-subtitle alignment engineer for Stellar Exam Prep YouTube Shorts. Every caption MUST appear at the exact millisecond (0.1s precision) the speaker begins speaking that line — never late or delayed. Keep lines short (3–6 words) with zero overlapping timestamps.',
          responseMimeType: 'application/json',
          responseSchema: restructureCaptionsSchema,
        },
      });

      const rawText = (response.text || '').trim();
      if (!rawText) {
        throw new Error('Gemini returned empty restructured captions. Please try again.');
      }

      const parsed = JSON.parse(rawText) as {
        captions?: Array<{
          startOffsetSec: number;
          endOffsetSec: number;
          text: string;
        }>;
      };

      const captions = (parsed.captions || [])
        .filter((c) => String(c.text || '').trim().length > 0)
        .map((c, idx) => {
          const s = Math.max(0, Math.min(durationSec - 0.4, Number(c.startOffsetSec) || 0));
          const e = Math.max(s + 0.4, Math.min(durationSec, Number(c.endOffsetSec) || s + 2.5));
          return {
            id: `cap-sync-${Date.now()}-${idx}`,
            startOffsetSec: Number(s.toFixed(1)),
            endOffsetSec: Number(e.toFixed(1)),
            text: String(c.text || '').trim(),
          };
        })
        .sort((a, b) => a.startOffsetSec - b.startOffsetSec);

      return res.json({ captions });
    } catch (err: unknown) {
      console.error('[restructure-captions] Error:', err);
      const message =
        err instanceof Error ? err.message : 'Failed to restructure captions for the new time range.';
      return res.status(500).json({ error: message });
    } finally {
      if (tempAudioPath && fs.existsSync(tempAudioPath)) {
        try {
          fs.unlinkSync(tempAudioPath);
        } catch {
          // ignore
        }
      }
      if (tempSlicedDriveAudio && fs.existsSync(tempSlicedDriveAudio)) {
        try {
          fs.unlinkSync(tempSlicedDriveAudio);
        } catch {
          // ignore
        }
      }
    }
  });

  app.post('/api/polish-hook', async (req, res) => {
    try {
      const rawCategory = String(req.body?.examCategory || 'SSC').trim();
      const examCategory = ALLOWED_EXAMS.has(rawCategory) ? rawCategory : 'SSC';
      const currentTitle = String(req.body?.title || '').trim();
      const categoryTag = String(req.body?.categoryTag || '').trim();
      const captionSnippet = String(req.body?.captionSnippet || '').trim();

      if (!currentTitle && !captionSnippet) {
        return res.status(400).json({ error: 'Provide a title or captions to generate hook ideas.' });
      }

      const ai = getGeminiClient();
      const hookSchema = {
        type: Type.OBJECT,
        properties: {
          hooks: {
            type: Type.ARRAY,
            description: '3 distinct, scroll-stopping Hinglish/English Shorts hook titles (max 62 characters each).',
            items: { type: Type.STRING },
          },
          youtubeDescription: {
            type: Type.STRING,
            description: 'Polished 2-line YouTube Shorts description mentioning Steller Exam Prep.',
          },
          telegramPost: {
            type: Type.STRING,
            description:
              'Ready-to-post Telegram message (short hook + key takeaway + CTA like "Full class link below 👇").',
          },
          hashtags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '5 targeted hashtags.',
          },
        },
        required: ['hooks', 'youtubeDescription', 'telegramPost', 'hashtags'],
      };

      const prompt = [
        `Target Indian Exam: ${examCategory}`,
        `Topic Tag: ${categoryTag || 'Exam Short Trick'}`,
        `Current Title: ${currentTitle}`,
        captionSnippet ? `Spoken Captions:\n${captionSnippet.slice(0, 1500)}` : '',
        'Write 3 viral YouTube Shorts / Instagram Reels Hinglish hook titles tailored for Indian aspirants (SSC, Banking, Railway, UP State): (1) Curiosity/Mistake-Trap hook, (2) Speed/2-Second Shortcut hook, (3) Direct PYQ Challenge hook. Keep every title under 60 characters. Also generate a crisp YouTube description, hashtags, and a ready-to-post Telegram channel post with CTA.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a viral YouTube Shorts title & EdTech copy specialist for Class2Shorts powered by Steller Exam Prep.',
          responseMimeType: 'application/json',
          responseSchema: hookSchema,
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim()) as {
        hooks?: string[];
        youtubeDescription?: string;
        telegramPost?: string;
        hashtags?: string[];
      };

      const hooks = Array.isArray(parsed.hooks)
        ? parsed.hooks.map((h) => String(h || '').trim()).filter(Boolean).slice(0, 4)
        : [];

      if (hooks.length === 0) {
        throw new Error('Could not generate hook titles. Please try again.');
      }

      return res.json({
        hooks,
        youtubeDescription: parsed.youtubeDescription || undefined,
        telegramPost: parsed.telegramPost || undefined,
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags
              .map((t) => {
                const c = String(t || '').trim().replace(/\s+/g, '');
                return c.startsWith('#') ? c : `#${c}`;
              })
              .filter((t) => t.length > 1)
          : undefined,
      });
    } catch (err: unknown) {
      console.error('[polish-hook] Error:', err);
      const message =
        err instanceof Error ? err.message : 'Failed to generate AI hook ideas.';
      return res.status(500).json({ error: message });
    }
  });

  app.use(
    '/api',
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const message =
        err instanceof Error ? err.message : 'Unexpected server error handling API request.';
      console.error('[api-error]', err);
      if (!res.headersSent) {
        res.status(400).json({ error: message });
      }
    }
  );

  return app;
}

let cachedApp: express.Express | null = null;

export function getApiApp(): express.Express {
  if (!cachedApp) {
    cachedApp = createApiApp();
  }
  return cachedApp;
}

export function handleApiRequest(req: unknown, res: unknown) {
  try {
    const app = getApiApp();
    return app(req as express.Request, res as express.Response);
  } catch (err) {
    console.error('[api-handler] Fatal error:', err);
    const anyRes = res as {
      headersSent?: boolean;
      statusCode?: number;
      setHeader?: (name: string, value: string) => void;
      end?: (body: string) => void;
    };
    if (anyRes && !anyRes.headersSent && typeof anyRes.end === 'function') {
      anyRes.statusCode = 500;
      anyRes.setHeader?.('Content-Type', 'application/json');
      anyRes.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Server initialization error.',
        })
      );
    }
    return undefined;
  }
}
