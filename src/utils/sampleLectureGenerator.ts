export const SAMPLE_SSC_TRANSCRIPT = `[00:00] Welcome students to Stellar Exam Prep! Trick 1 — SSC CGL Successive Percentage Trap! Price pehle 20% badhaya aur phir 20% ghataya. 90% students zero percent mark karke negative marking le aate hain! Golden formula: Hamesha loss = X square by 100 = 4% net decrease!
[00:03] Trick 2 — Reasoning Clock Mirror Image Shortcut! Exam mein 3 bajkar 40 minute ka mirror image puche toh diagram mat banao! Seedha 11:60 minus 3:40 = 8 bajkar 20 minute! 2 second mein full marks guaranteed!
[00:06] Trick 3 — Indian Polity Article 32 vs Article 226 Trap! Writ jurisdiction kiski zyada wide hai — Supreme Court ya High Court? Majority Supreme Court tick karte hain jo galat hai! High Court Article 226 fundamental aur legal dono rights pe writ issue karta hai!
[00:09] Trick 4 — Rapid Square Trick for Numbers Ending in 5! 85 ka square nikalna hai? Last mein 25 likho, aur 8 ko 9 se multiply karo: 8 times 9 = 72! Answer: 7225! Subscribe to Stellar Exam Prep!`;

const SAMPLE_SLIDES = [
  {
    startSec: 0,
    endSec: 11,
    tag: 'SSC CGL QUANT · TRICK 01',
    heading: 'Successive % Trap: +20% then -20%',
    formula: 'Net Loss = (X² / 100)%  →  20² / 100 = 4% Decrease',
    note: '90% Aspirants mark "0% Change" and lose 2.5 marks!',
  },
  {
    startSec: 11,
    endSec: 22,
    tag: 'REASONING · CLOCK SHORTCUT',
    heading: 'Mirror Image of 03:40 in 2 Seconds',
    formula: '11:60 − 03:40 = 08:20  (No Clock Diagram Needed)',
    note: 'Use 23:60 when time is between 12:00 and 12:59',
  },
  {
    startSec: 22,
    endSec: 33,
    tag: 'INDIAN POLITY · PYQ TRAP',
    heading: 'Article 32 (SC) vs Article 226 (HC)',
    formula: 'High Court Writ Jurisdiction > Supreme Court',
    note: 'HC issues writs for both Fundamental & Ordinary Legal Rights',
  },
  {
    startSec: 33,
    endSec: 44,
    tag: 'MENTAL MATH · 2-SEC SQUARE',
    heading: 'Square Any Number Ending in 5 (e.g. 85²)',
    formula: '8 × (8 + 1) | 25  →  72 | 25  =  7225',
    note: 'Works instantly for 35², 65², 85², 115² in Banking & SSC',
  },
];

/**
 * Generates a real playable 16:9 lecture video (WebM with audio track) in ~4 seconds
 * using Canvas + WebAudio + MediaRecorder so users can test Gemini AI + FFmpeg.wasm immediately.
 */
export async function generateSampleClassVideo(
  onStatus?: (msg: string) => void
): Promise<File> {
  onStatus?.('Generating sample 16:9 SSC Quant & Polity class recording...');

  const width = 1280;
  const height = 720;
  const totalSeconds = 42;
  const speedUpFactor = 8; // Record smoothly in ~5.2 seconds real time, or record real-time?
  // Note: MediaRecorder timestamps follow wall-clock time, so to produce a real 36-second
  // playable clip cleanly without waiting 42s, let's build a crisp 16-second demo class
  // OR render a 36s video instantly with FFmpeg.wasm!
  // WAIT — FFmpeg.wasm can synthesize a real 40-second 16:9 MP4 from 4 crisp slide PNGs in ~3 seconds!
  void speedUpFactor;
  void totalSeconds;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const drawSlide = (slideIndex: number, elapsedSec: number) => {
    const slide = SAMPLE_SLIDES[slideIndex] || SAMPLE_SLIDES[0];

    // Deep classroom smartboard background
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#0B1325');
    bg.addColorStop(1, '#111E3A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle smartboard grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Top studio bar on smartboard
    ctx.fillStyle = '#080D1A';
    ctx.fillRect(0, 0, width, 84);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 82, width, 3);

    ctx.font = '700 26px "Bricolage Grotesque", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText('STELLAR EXAM PREP  ·  LIVE SMARTBOARD CLASS', 48, 52);

    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillStyle = '#F59E0B';
    ctx.textAlign = 'right';
    const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const ss = String(Math.floor(elapsedSec % 60)).padStart(2, '0');
    ctx.fillText(`CLASS TIME  ${mm}:${ss}`, width - 48, 52);

    // Slide tag
    ctx.textAlign = 'left';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#38BDF8';
    ctx.fillText(slide.tag, 64, 170);

    // Main Question / Heading
    ctx.font = '700 50px "Bricolage Grotesque", sans-serif';
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(slide.heading, 64, 245);

    // Highlighted Formula Box
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(64, 300, width - 128, 140, 18);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 38px "JetBrains Mono", monospace';
    ctx.fillStyle = '#FDE047';
    ctx.fillText(slide.formula, 96, 384);

    // Bottom Key Trap Callout
    ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(`Exam Alert: ${slide.note}`, 64, 525);

    // Progress bar at bottom of smartboard
    ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.fillRect(64, 632, width - 128, 10);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(64, 632, ((width - 128) * Math.min(1, elapsedSec / 12)), 10);
  };

  // Record a crisp 12-second multi-slide class sample with gentle audio tone so MediaRecorder finishes fast
  const stream = canvas.captureStream(24);
  const audioCtx = new AudioContext();
  const dest = audioCtx.createMediaStreamDestination();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 220;
  gain.gain.value = 0.015; // subtle audible classroom hum so audio stream exists
  osc.connect(gain);
  gain.connect(dest);
  osc.start();

  const combined = new MediaStream([
    ...stream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
    ? 'video/webm;codecs=vp8,opus'
    : 'video/webm';

  const recorder = new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 2_000_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const durationMs = 12000;
  const startWall = performance.now();

  return new Promise<File>((resolve, reject) => {
    recorder.onerror = () => {
      osc.stop();
      audioCtx.close();
      reject(new Error('Failed to generate sample class recording.'));
    };

    recorder.onstop = () => {
      osc.stop();
      audioCtx.close();
      const blob = new Blob(chunks, { type: 'video/webm' });
      resolve(new File([blob], 'stellar_ssc_cgl_quant_class_sample.webm', { type: 'video/webm' }));
    };

    recorder.start(250);

    const tick = () => {
      const elapsedMs = performance.now() - startWall;
      const elapsedSec = elapsedMs / 1000;
      const slideIdx = Math.min(SAMPLE_SLIDES.length - 1, Math.floor(elapsedSec / 3));
      // Subtle pitch shift per slide transition
      osc.frequency.setValueAtTime(220 + slideIdx * 45, audioCtx.currentTime);
      drawSlide(slideIdx, elapsedSec);

      if (elapsedMs < durationMs) {
        requestAnimationFrame(tick);
      } else {
        recorder.stop();
      }
    };

    drawSlide(0, 0);
    requestAnimationFrame(tick);
  });
}
