export type NavTab = 'home' | 'history' | 'settings';
export type Mode = 'online' | 'offline';
export type Provider = 'google' | 'openai';
export type Language = 'auto' | 'english' | 'hinglish' | 'hindi';
export type SpeedMode = 'fast' | 'accurate';
export type HistoryRetention = 'never' | '1d' | '7d' | '30d';
export type RecordingStatus = 'idle' | 'recording' | 'processing' | 'success' | 'error';

export interface HotkeyConfig {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  key: string; // e.g. 'A', '1', 'F8'
}

export interface TextProcessingOptions {
  enabled: boolean;
  punctuation: boolean;
  capitalization: boolean;
  removeFillers: boolean;
  preserveEntities: boolean;
  showRawAndCorrected: boolean;
}

export interface OfflineModelState {
  englishDownloaded: boolean;
  englishModelName: string;
  englishSizeLabel: string;
  multilingualDownloaded: boolean;
  multilingualModelName: string;
  multilingualSizeLabel: string;
}

export interface AppSettings {
  mode: Mode;
  autoSwitchOffline: boolean;
  provider: Provider;
  googleTranscribeModel: string;
  googleCorrectionModel: string;
  openaiModel: string;
  language: Language;
  selectedMicId: string;
  startHotkey: HotkeyConfig;
  showFloatingPill: boolean;
  minimizeToTray: boolean;
  startWithWindows: boolean;
  reduceMotion: boolean;
  speedMode: SpeedMode;
  instantCleanup: boolean;
  saveHistory: boolean;
  historyLimit: 25 | 50 | 100 | 200;
  historyRetention: HistoryRetention;
  textProcessing: TextProcessingOptions;
  offlineModel: OfflineModelState;
}

export interface DictationEntry {
  id: string;
  createdAt: number; // epoch ms
  durationMs: number;
  language: Language;
  mode: Mode;
  provider: Provider | 'local';
  modelUsed: string;
  rawText: string;
  correctedText: string;
  unchanged: boolean;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export const DEFAULT_HOTKEY: HotkeyConfig = {
  ctrl: false,
  alt: true,
  shift: false,
  meta: false,
  key: 'A',
};

export const DEFAULT_SETTINGS: AppSettings = {
  mode: 'online',
  autoSwitchOffline: true,
  provider: 'google',
  googleTranscribeModel: 'gemini-3.5-transcribe',
  googleCorrectionModel: 'gemini-3.5-flash-lite',
  openaiModel: 'gpt-4o-transcribe',
  language: 'auto',
  selectedMicId: 'default',
  startHotkey: DEFAULT_HOTKEY,
  showFloatingPill: true,
  minimizeToTray: true,
  startWithWindows: false,
  reduceMotion: false,
  speedMode: 'fast',
  instantCleanup: false,
  saveHistory: true,
  historyLimit: 50,
  historyRetention: '7d',
  textProcessing: {
    enabled: true,
    punctuation: true,
    capitalization: true,
    removeFillers: true,
    preserveEntities: true,
    showRawAndCorrected: true,
  },
  offlineModel: {
    englishDownloaded: false,
    englishModelName: 'whisper-base.en',
    englishSizeLabel: '142 MB',
    multilingualDownloaded: false,
    multilingualModelName: 'whisper-large-v3-turbo-q5',
    multilingualSizeLabel: '809 MB',
  },
};

export const MAX_HISTORY_ITEMS = 50;

export const GEMINI_CORRECTION_MODELS: Array<{
  id: string;
  label: string;
  description: string;
}> = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    description: 'Lightest & fastest (Default)',
  },
  {
    id: 'gemini-helium',
    label: 'Gemini Helium (Flash)',
    description: 'Fast & balanced proofreading',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    description: 'Stronger grammar & Hinglish accuracy',
  },
];

export const LANGUAGE_LABELS: Record<Language, string> = {
  auto: 'Auto',
  english: 'English',
  hinglish: 'Hinglish',
  hindi: 'हिन्दी',
};
