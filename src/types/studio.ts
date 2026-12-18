export type ExamCategory =
  | 'SSC'
  | 'Banking & Insurance'
  | 'Railway'
  | 'UP State Exams';

export const EXAM_CATEGORIES: {
  id: ExamCategory;
  shortLabel: string;
  focusExamples: string;
}[] = [
  {
    id: 'SSC',
    shortLabel: 'SSC',
    focusExamples: 'CGL, CHSL, MTS, CPO · Quant short tricks, vocab & GS traps',
  },
  {
    id: 'Banking & Insurance',
    shortLabel: 'Banking & Insurance',
    focusExamples: 'IBPS PO/Clerk, SBI, RBI, LIC · DI shortcuts, puzzles & syllogism',
  },
  {
    id: 'Railway',
    shortLabel: 'Railway',
    focusExamples: 'RRB NTPC, Group D, ALP · Science formulas, math tricks & static GK',
  },
  {
    id: 'UP State Exams',
    shortLabel: 'UP State Exams',
    focusExamples: 'UPPSC, UP Police, PET, RO/ARO · UP GK, Hindi vyakaran & polity',
  },
];

export type ReelDesignId =
  | 'stellar-classic'
  | 'gold-spotlight'
  | 'crimson-alert'
  | 'ivory-editorial'
  | 'emerald-focus';

export interface ReelDesignPreset {
  id: ReelDesignId;
  name: string;
  subtitle: string;
  swatchHex: string;
  accentHex: string;
  tagLabel: string;
}

export const REEL_DESIGNS: ReelDesignPreset[] = [
  {
    id: 'stellar-classic',
    name: 'Royal Navy',
    subtitle: 'Signature navy & gold studio frame',
    swatchHex: '#132B5E',
    accentHex: '#F59E0B',
    tagLabel: 'Classic',
  },
  {
    id: 'gold-spotlight',
    name: 'Saffron Studio',
    subtitle: 'High-impact golden banner ribbon',
    swatchHex: '#B45309',
    accentHex: '#FBBF24',
    tagLabel: 'High CTR',
  },
  {
    id: 'crimson-alert',
    name: 'Exam Alert',
    subtitle: 'Bold crimson banner for PYQ traps',
    swatchHex: '#991B1B',
    accentHex: '#EF4444',
    tagLabel: 'Urgent',
  },
  {
    id: 'ivory-editorial',
    name: 'Paper & Ink',
    subtitle: 'Crisp light studio card with navy type',
    swatchHex: '#F1F5F9',
    accentHex: '#1B439B',
    tagLabel: 'Light',
  },
  {
    id: 'emerald-focus',
    name: 'Clean Pro',
    subtitle: 'Minimalist slate frame & teal edge',
    swatchHex: '#064E3B',
    accentHex: '#10B981',
    tagLabel: 'Minimal',
  },
];

export interface CaptionLine {
  id: string;
  startOffsetSec: number;
  endOffsetSec: number;
  text: string;
}

export const SPEED_PRESETS = [1, 1.25, 1.5, 1.75, 2] as const;
export type PlaybackSpeed = (typeof SPEED_PRESETS)[number];

export type VideoFrameMode = 'fit-16-9' | 'zoom-115' | 'focus-4-3';

export const FRAME_MODES: {
  id: VideoFrameMode;
  label: string;
  description: string;
}[] = [
  { id: 'fit-16-9', label: 'Fit 16:9', description: 'Full uncropped board view' },
  { id: 'zoom-115', label: 'Zoom 1.15×', description: 'Slightly closer text visibility' },
  { id: 'focus-4-3', label: 'Stage 4:3', description: 'Larger center crop for boards' },
];

export interface ViralShortSegment {
  id: string;
  title: string;
  categoryTag: string;
  startTime: string; // MM:SS or HH:MM:SS
  endTime: string; // MM:SS or HH:MM:SS
  hookRationale: string;
  playbackSpeed: PlaybackSpeed;
  designId?: ReelDesignId;
  frameMode?: VideoFrameMode;
  captionOffsetSec?: number;
  showCaptions?: boolean;
  includeBgMusic?: boolean;
  captions: CaptionLine[];
  youtubeDescription: string;
  telegramPost?: string;
  hashtags: string[];
}

export type ThemeMode = 'light' | 'dark';
export type CaptionTheme = 'amber-bold' | 'white-box' | 'high-contrast';
export type ExportResolution = '1080p' | '720p';

export interface BrandSettings {
  brandName: string;
  brandTagline: string;
  hasOutroVideo: boolean;
  outroVideoName: string | null;
  outroDurationSec: number;
  hasLogoImage: boolean;
  logoImageName: string | null;
  autoGenerateLogoOutro: boolean;
  captionTheme: CaptionTheme;
  exportResolution: ExportResolution;
  showHeaderBanner: boolean;
  showCaptions: boolean;
  showWatermark: boolean;
  watermarkOpacity: number; // 0.2 to 0.7
  removeSilence: boolean;
  silenceThresholdSec: number; // 0.5 to 3.0
  normalizeAudio: boolean;
  hasBgMusic: boolean;
  bgMusicName: string | null;
  bgMusicVolume: number; // 0.02 to 0.25
}

export const DEFAULT_BRAND_SETTINGS: BrandSettings = {
  brandName: 'Stellar Exam Prep',
  brandTagline: 'A Complete Government Exam Preparation Platform',
  hasOutroVideo: false,
  outroVideoName: null,
  outroDurationSec: 2,
  hasLogoImage: false,
  logoImageName: null,
  autoGenerateLogoOutro: true,
  captionTheme: 'amber-bold',
  exportResolution: '1080p',
  showHeaderBanner: true,
  showCaptions: true,
  showWatermark: true,
  watermarkOpacity: 0.4,
  removeSilence: false,
  silenceThresholdSec: 1.5,
  normalizeAudio: true,
  hasBgMusic: false,
  bgMusicName: null,
  bgMusicVolume: 0.09,
};

export type RenderStage =
  | 'idle'
  | 'loading-engine'
  | 'stage-a-cut'
  | 'stage-b-overlays'
  | 'stage-b-encode'
  | 'stage-b-outro'
  | 'completed'
  | 'error';

export interface RenderJobState {
  stage: RenderStage;
  progress: number; // 0 to 100
  message: string;
  designId?: ReelDesignId;
  outputUrl?: string;
  outputSizeBytes?: number;
  renderedAt?: number;
  error?: string;
}

export interface VideoMetadata {
  name: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  url: string;
}
