import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Globe,
  HardDrive,
  Mic,
  RotateCcw,
  Shield,
  Sparkles,
  Square,
  Undo2,
  Wifi,
  WifiOff,
  ClipboardPaste,
} from 'lucide-react';
import type {
  AppSettings,
  Language,
  Mode,
  Provider,
  RecordingStatus,
} from '../types';
import { LANGUAGE_LABELS } from '../types';
import { computeTranscriptDiff } from '../utils/diffWords';
import { formatHotkey, hotkeyKeys } from '../utils/hotkey';
import type { MicDevice } from '../hooks/useAudioRecorder';

interface HomeViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  status: RecordingStatus;
  statusError: string | null;
  isOnline: boolean;
  serverConfigured: boolean;
  devices: MicDevice[];
  activeMicLabel: string;
  durationMs: number;
  micLevel: number;
  waveBars: number[];
  rawText: string;
  correctedText: string;
  lastModelUsed: string;
  lastDurationMs: number;
  lastPasteTargetText: string;
  canUndoPaste: boolean;
  onStartListening: () => void;
  onStopListening: () => void;
  onCopyRaw: () => void;
  onPasteCorrected: () => void;
  onUndoLastPaste: () => void;
  onOpenSettings: () => void;
  onRequestOfflineModel: (pack?: 'english' | 'multilingual') => void;
  onPromptHindiChoice: (lang: Language) => void;
  onSwitchOnlineWithLanguage: (lang: Language) => void;
  onOfflineLanguagePrompt: (lang: Language | null) => void;
  pendingOnlineLang: Language | null;
  onRetry: () => void;
  onLoadQuickOfflineDemo?: (text: string) => void;
}

function formatTimer(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function HomeView({
  settings,
  onUpdateSettings,
  status,
  statusError,
  isOnline,
  serverConfigured,
  devices,
  activeMicLabel,
  durationMs,
  micLevel,
  waveBars,
  rawText,
  correctedText,
  lastModelUsed,
  lastDurationMs,
  lastPasteTargetText,
  canUndoPaste,
  onStartListening,
  onStopListening,
  onCopyRaw,
  onPasteCorrected,
  onUndoLastPaste,
  onOpenSettings,
  onRequestOfflineModel,
  onPromptHindiChoice,
  onSwitchOnlineWithLanguage,
  onOfflineLanguagePrompt,
  pendingOnlineLang,
  onRetry,
  onLoadQuickOfflineDemo,
}: HomeViewProps) {
  const [copiedRaw, setCopiedRaw] = useState(false);
  const [pastedDone, setPastedDone] = useState(false);
  const [manualDraft, setManualDraft] = useState('');
  const pasteBoxRef = useRef<HTMLTextAreaElement>(null);

  const hotkeyText = formatHotkey(settings.startHotkey);
  const hkParts = hotkeyKeys(settings.startHotkey);

  const diff = useMemo(
    () => computeTranscriptDiff(rawText, correctedText),
    [rawText, correctedText]
  );

  const modeThumbStyle = {
    width: 'calc(50% - 4px)',
    transform: settings.mode === 'online' ? 'translateX(0)' : 'translateX(100%)',
  };

  const languages: Language[] = ['auto', 'english', 'hinglish', 'hindi'];
  const langIdx = Math.max(0, languages.indexOf(settings.language));
  const langThumbStyle = {
    width: 'calc(25% - 2px)',
    transform: `translateX(${langIdx * 100}%)`,
  };

  const provIdx = settings.provider === 'google' ? 0 : 1;
  const provThumbStyle = {
    width: 'calc(50% - 4px)',
    transform: `translateX(${provIdx * 100}%)`,
  };

  const handleModeChange = (nextMode: Mode) => {
    if (nextMode === 'offline') {
      if (!settings.offlineModel.englishDownloaded && !settings.offlineModel.multilingualDownloaded) {
        onRequestOfflineModel('english');
        return;
      }
      if (!settings.offlineModel.multilingualDownloaded && settings.language !== 'english') {
        onUpdateSettings({ mode: 'offline', language: 'english' });
        onOfflineLanguagePrompt(null);
        return;
      }
    } else {
      onOfflineLanguagePrompt(null);
    }
    onUpdateSettings({ mode: nextMode });
  };

  const handleLanguageClick = (lang: Language) => {
    if (
      settings.mode === 'offline' &&
      lang !== 'english' &&
      !settings.offlineModel.multilingualDownloaded
    ) {
      onOfflineLanguagePrompt(lang);
      onPromptHindiChoice(lang);
      return;
    }
    onOfflineLanguagePrompt(null);
    onUpdateSettings({ language: lang });
  };

  const handleProviderChange = (provider: Provider) => {
    onUpdateSettings({ provider });
  };

  const handleCopyRawClick = () => {
    onCopyRaw();
    setCopiedRaw(true);
    window.setTimeout(() => setCopiedRaw(false), 1600);
  };

  const handlePasteClick = () => {
    onPasteCorrected();
    setPastedDone(true);
    window.setTimeout(() => setPastedDone(false), 1600);
  };

  const meterSegments = 12;
  const litSegments = Math.round((micLevel / 100) * meterSegments);

  const connectionLabel =
    settings.mode === 'offline'
      ? { icon: HardDrive, text: 'Offline · Local PC', color: 'text-[#86EFAC]' }
      : !isOnline
        ? { icon: WifiOff, text: 'No internet', color: 'text-[#FCA5A5]' }
        : settings.provider === 'openai'
          ? { icon: Wifi, text: 'OpenAI selected', color: 'text-[#FDE68A]' }
          : serverConfigured
            ? { icon: Wifi, text: 'Online · Gemini ready', color: 'text-[#86EFAC]' }
            : { icon: AlertCircle, text: 'Server key missing', color: 'text-[#FCA5A5]' };

  const ConnIcon = connectionLabel.icon;

  return (
    <div className="flex flex-col gap-4 h-full min-h-0 anim-screen">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[25px] font-bold tracking-[-0.015em] text-[#F8FAFC] leading-tight">
            Voice Workspace
          </h1>
          <p className="text-[13.5px] text-[#A5B0C5] mt-1">
            Speak naturally. Get accurate text.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-2 bg-[#202943]/80 border border-[#A5B4FC]/10 hover:border-[#A5B4FC]/30 rounded-full px-3.5 py-2 text-[12.5px] font-medium text-[#A5B0C5] transition-[border-color,color] duration-150 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <ConnIcon className={`w-3.5 h-3.5 ${connectionLabel.color}`} />
          <span className="text-[#F8FAFC] font-semibold">{connectionLabel.text}</span>
        </button>
      </header>

      {/* Main Recording Card */}
      <section className="bg-[#202943] border border-[#A5B4FC]/10 rounded-2xl p-5 flex gap-7 items-stretch max-lg:flex-col max-lg:gap-5">
        {/* Left: Mic Button + Status + Hotkey Pill */}
        <div className="w-[276px] max-lg:w-full shrink-0 flex flex-col items-center justify-center text-center gap-3 py-1">
          {status === 'recording' && (
            <span className="inline-flex items-center gap-1.5 bg-[#F9A8D4]/14 border border-[#F9A8D4]/35 text-[#F9A8D4] text-[11px] font-bold tracking-[0.1em] uppercase rounded-full px-3 py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F9A8D4] anim-blink" />
              Listening
            </span>
          )}

          <div className="relative w-[104px] h-[104px] grid place-items-center">
            {status !== 'processing' && status !== 'error' && (
              <>
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full border-[1.5px] pointer-events-none ${
                    status === 'recording'
                      ? 'border-[#60A5FA]/55 anim-ring-rec'
                      : 'border-[#A5B4FC]/40 anim-ring-idle'
                  }`}
                />
                <span
                  aria-hidden="true"
                  style={{ animationDelay: status === 'recording' ? '0.7s' : '1.4s' }}
                  className={`absolute inset-0 rounded-full border-[1.5px] pointer-events-none ${
                    status === 'recording'
                      ? 'border-[#60A5FA]/55 anim-ring-rec'
                      : 'border-[#A5B4FC]/40 anim-ring-idle'
                  }`}
                />
              </>
            )}

            <button
              type="button"
              onClick={status === 'recording' ? onStopListening : onStartListening}
              disabled={status === 'processing'}
              aria-label={status === 'recording' ? 'Stop listening and transcribe' : 'Start listening'}
              className={`w-[88px] h-[88px] rounded-full relative z-10 grid place-items-center text-white transition-[transform,box-shadow,background] duration-[130ms] ease-out active:scale-[0.97] active:duration-[90ms] cursor-pointer disabled:opacity-75 disabled:cursor-wait ${
                status === 'recording'
                  ? 'bg-gradient-to-br from-[#818CF8] to-[#6366F1] anim-mic-pulse hover:scale-[1.03]'
                  : status === 'processing'
                    ? 'bg-gradient-to-br from-[#3B4266] to-[#262E4E] border border-[#FDE68A]/40'
                    : status === 'error'
                      ? 'bg-gradient-to-br from-[#9F4B58] to-[#6E3241] shadow-[0_12px_30px_rgba(252,165,165,0.25)] hover:-translate-y-0.5'
                      : 'bg-gradient-to-br from-[#818CF8] to-[#6366F1] shadow-[0_14px_34px_rgba(99,102,241,0.45),inset_0_1px_0_rgba(255,255,255,0.35)] hover:-translate-y-0.5 hover:scale-[1.02] hover:shadow-[0_18px_40px_rgba(99,102,241,0.55),inset_0_1px_0_rgba(255,255,255,0.35)]'
              }`}
            >
              {status === 'recording' ? (
                <Square className="w-7 h-7 fill-white text-white" />
              ) : status === 'processing' ? (
                <span className="w-8 h-8 rounded-full border-[3px] border-[#FDE68A]/25 border-t-[#FDE68A] animate-spin" />
              ) : status === 'success' ? (
                <svg className="w-9 h-9 text-[#86EFAC]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 13l4 4L19 7" className="anim-check-draw" />
                </svg>
              ) : (
                <Mic className="w-9 h-9" />
              )}
            </button>
          </div>

          {status === 'recording' ? (
            <div className="font-mono-tabular text-[32px] font-semibold tracking-[0.04em] text-[#F8FAFC] leading-none">
              {formatTimer(durationMs)}
            </div>
          ) : (
            <div className="text-[18px] font-bold tracking-[-0.01em] text-[#F8FAFC]">
              {status === 'processing'
                ? 'Cleaning up...'
                : status === 'success'
                  ? 'Ready to paste'
                  : status === 'error'
                    ? 'Could not transcribe'
                    : 'Start speaking'}
            </div>
          )}

          <p className="text-[12.5px] text-[#A5B0C5] -mt-1.5">
            {status === 'recording'
              ? 'Tap Alt or click square to finish'
              : status === 'processing'
                ? 'Checking grammar & punctuation'
                : status === 'error'
                  ? 'Fix the note below or try again'
                  : 'Click the mic or press your hotkey'}
          </p>

          <div
            className={`inline-flex items-center gap-1.5 bg-[#12152A] border rounded-full px-3.5 py-1.5 text-[12px] whitespace-nowrap transition-colors ${
              status === 'recording'
                ? 'border-[#FDE68A]/45 text-[#F8FAFC]'
                : 'border-[#A5B4FC]/16 text-[#718096]'
            }`}
          >
            {hkParts.map((part, idx) => (
              <kbd key={`${part}-${idx}`} className={status === 'recording' ? 'hot' : ''}>
                {part}
              </kbd>
            ))}
            <span>start ·</span>
            <kbd className={status === 'recording' ? 'hot' : ''}>Alt</kbd>
            <span>stop</span>
          </div>
          <span className="sr-only">Current hotkey: {hotkeyText} start, Alt stop</span>
        </div>

        {/* Vertical divider */}
        <div className="w-px bg-[#A5B4FC]/10 shrink-0 max-lg:h-px max-lg:w-full" />

        {/* Right: Controls */}
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-3.5">
          {/* Live waveform when recording */}
          {status === 'recording' && (
            <div className="flex items-center gap-3.5 bg-[#12152A]/85 border border-[#60A5FA]/25 rounded-xl px-4 py-3">
              <div className="flex items-center gap-[3.5px] h-11 flex-1 min-w-0 overflow-hidden" aria-label="Live audio waveform">
                {waveBars.map((bar, idx) => (
                  <span
                    key={idx}
                    className="flex-1 min-w-[3px] max-w-[8px] rounded-full bg-gradient-to-t from-[#60A5FA] to-[#A5B4FC] transition-[height] duration-[90ms] ease-out"
                    style={{ height: `${Math.round(bar * 100)}%` }}
                  />
                ))}
              </div>
              <span className="text-[12px] font-mono-tabular font-semibold text-[#60A5FA] shrink-0">
                {micLevel}%
              </span>
            </div>
          )}

          {/* Mode switch [ Online | Offline ] */}
          <div className="flex items-center gap-3.5 max-sm:flex-col max-sm:items-stretch max-sm:gap-1.5">
            <span className="w-[84px] shrink-0 text-[11.5px] font-semibold tracking-[0.1em] uppercase text-[#718096]">
              Mode
            </span>
            <div className="relative flex flex-1 bg-[#12152A] border border-[#A5B4FC]/10 rounded-[13px] p-1">
              <span
                aria-hidden="true"
                className="absolute top-1 bottom-1 left-1 rounded-[10px] bg-gradient-to-br from-[#818CF8] to-[#6366F1] shadow-[0_4px_14px_rgba(99,102,241,0.38)] transition-[transform,width] duration-[220ms] ease-in-out"
                style={modeThumbStyle}
              />
              <button
                type="button"
                onClick={() => handleModeChange('online')}
                className={`relative z-10 flex-1 flex items-center justify-center gap-2 py-2.5 px-3 text-[13.5px] font-semibold rounded-[10px] min-h-[42px] transition-colors duration-[180ms] cursor-pointer whitespace-nowrap ${
                  settings.mode === 'online' ? 'text-white' : 'text-[#718096] hover:text-[#A5B0C5]'
                }`}
              >
                <Globe className="w-4 h-4" />
                Online
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('offline')}
                className={`relative z-10 flex-1 flex items-center justify-center gap-2 py-2.5 px-3 text-[13.5px] font-semibold rounded-[10px] min-h-[42px] transition-colors duration-[180ms] cursor-pointer whitespace-nowrap ${
                  settings.mode === 'offline' ? 'text-white' : 'text-[#718096] hover:text-[#A5B0C5]'
                }`}
              >
                <HardDrive className="w-4 h-4" />
                Offline
              </button>
            </div>
          </div>

          {/* Provider selector (collapses smoothly when Offline) */}
          <div
            className={`overflow-hidden transition-[max-height,opacity] duration-[260ms] ease-in-out ${
              settings.mode === 'online' ? 'max-h-[68px] opacity-100' : 'max-h-0 opacity-0'
            }`}
          >
            <div className="flex items-center gap-3.5 max-sm:flex-col max-sm:items-stretch max-sm:gap-1.5">
              <span className="w-[84px] shrink-0 text-[11.5px] font-semibold tracking-[0.1em] uppercase text-[#718096]">
                Provider
              </span>
              <div className="relative flex flex-1 bg-[#12152A] border border-[#A5B4FC]/10 rounded-[11px] p-1">
                <span
                  aria-hidden="true"
                  className="absolute top-1 bottom-1 left-1 rounded-[8px] bg-[#818CF8]/28 border border-[#A5B4FC]/35 transition-[transform,width] duration-[220ms] ease-in-out"
                  style={provThumbStyle}
                />
                <button
                  type="button"
                  onClick={() => handleProviderChange('google')}
                  className={`relative z-10 flex-1 py-1.5 px-2.5 text-[12.5px] font-semibold rounded-[8px] min-h-[36px] transition-colors cursor-pointer whitespace-nowrap ${
                    settings.provider === 'google' ? 'text-white' : 'text-[#718096] hover:text-[#A5B0C5]'
                  }`}
                >
                  Google (Gemini)
                </button>
                <button
                  type="button"
                  onClick={() => handleProviderChange('openai')}
                  className={`relative z-10 flex-1 py-1.5 px-2.5 text-[12.5px] font-semibold rounded-[8px] min-h-[36px] transition-colors cursor-pointer whitespace-nowrap ${
                    settings.provider === 'openai' ? 'text-white' : 'text-[#718096] hover:text-[#A5B0C5]'
                  }`}
                >
                  OpenAI (ChatGPT)
                </button>
              </div>
            </div>
          </div>

          {/* Language selector */}
          <div className="flex items-center gap-3.5 max-sm:flex-col max-sm:items-stretch max-sm:gap-1.5">
            <span className="w-[84px] shrink-0 text-[11.5px] font-semibold tracking-[0.1em] uppercase text-[#718096]">
              Language
            </span>
            <div className="relative flex flex-1 bg-[#12152A] border border-[#A5B4FC]/10 rounded-[11px] p-1">
              <span
                aria-hidden="true"
                className="absolute top-1 bottom-1 left-1 rounded-[8px] bg-[#818CF8]/28 border border-[#A5B4FC]/35 transition-[transform,width] duration-[220ms] ease-in-out"
                style={langThumbStyle}
              />
              {languages.map((lang) => {
                const needsOnline =
                  settings.mode === 'offline' &&
                  lang !== 'english' &&
                  !settings.offlineModel.multilingualDownloaded;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => handleLanguageClick(lang)}
                    title={needsOnline ? `${LANGUAGE_LABELS[lang]} uses Online mode` : undefined}
                    className={`relative z-10 flex-1 py-1.5 px-2 text-[12.5px] font-semibold rounded-[8px] min-h-[36px] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                      settings.language === lang
                        ? 'text-white'
                        : needsOnline
                          ? 'text-[#718096]/90 hover:text-[#A5B4FC]'
                          : 'text-[#718096] hover:text-[#A5B0C5]'
                    }`}
                  >
                    <span>{LANGUAGE_LABELS[lang]}</span>
                    {needsOnline && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#60A5FA]/80 shrink-0"
                        aria-label="Online"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Inline prompt when user taps Hindi / Hinglish / Auto while Offline */}
          {settings.mode === 'offline' && pendingOnlineLang && !settings.offlineModel.multilingualDownloaded && (
            <div className="pl-[98px] max-sm:pl-0">
              <div className="flex items-center gap-2.5 flex-wrap bg-[#60A5FA]/[0.09] border border-[#60A5FA]/30 rounded-xl px-3.5 py-2.5 text-[12px] text-[#DCE4F7]">
                <Globe className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
                <span className="flex-1 min-w-[160px]">
                  <b className="text-white">{LANGUAGE_LABELS[pendingOnlineLang]}</b> uses Online mode (skips the 809 MB pack).
                </span>
                <button
                  type="button"
                  onClick={() => onSwitchOnlineWithLanguage(pendingOnlineLang)}
                  className="px-2.5 py-1 rounded-lg bg-gradient-to-br from-[#818CF8] to-[#6366F1] text-white font-semibold cursor-pointer shrink-0"
                >
                  Go Online
                </button>
                <button
                  type="button"
                  onClick={() => onRequestOfflineModel('multilingual')}
                  className="px-2 py-1 rounded-lg text-[#A5B0C5] hover:text-white font-medium cursor-pointer shrink-0"
                >
                  809 MB pack
                </button>
              </div>
            </div>
          )}

          {/* Privacy note + Mic selector + Live meter */}
          <div className="flex flex-col gap-2.5 pl-[98px] max-sm:pl-0">
            <p className="flex items-start gap-2 text-[12px] text-[#718096] leading-relaxed">
              <Shield className="w-3.5 h-3.5 text-[#A5B4FC] shrink-0 mt-0.5" />
              {settings.mode === 'offline' ? (
                settings.offlineModel.multilingualDownloaded ? (
                  <span>
                    <b className="text-[#86EFAC] font-semibold">Online & Offline ready.</b> English, Hinglish & Hindi work without internet ({settings.offlineModel.multilingualSizeLabel} pack).
                  </span>
                ) : (
                  <span>
                    <b className="text-[#86EFAC] font-semibold">English works Online & Offline ({settings.offlineModel.englishSizeLabel}).</b> For Hindi, pick <b className="text-[#A5B0C5]">Online</b> or download the <b className="text-[#A5B0C5]">809 MB</b> pack.
                  </span>
                )
              ) : (
                <span>
                  Online sends audio to{' '}
                  <b className="text-[#A5B0C5] font-semibold">
                    {settings.provider === 'google' ? 'Google Gemini' : 'OpenAI ChatGPT'}
                  </b>
                  . Free tiers have limits.{' '}
                  {settings.provider === 'openai' && (
                    <span className="text-[#FDE68A]">This web preview uses the Gemini server proxy.</span>
                  )}
                </span>
              )}
            </p>

            <div className="flex items-center gap-3 flex-wrap">
              <select
                aria-label="Microphone device"
                value={settings.selectedMicId}
                onChange={(e) => onUpdateSettings({ selectedMicId: e.target.value })}
                className="bg-[#12152A] border border-[#A5B4FC]/14 rounded-[9px] px-2.5 py-1.5 text-[12px] text-[#A5B0C5] outline-none focus:border-[#818CF8] max-w-[240px] truncate cursor-pointer"
              >
                <option value="default">Default Microphone</option>
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>

              <div className="flex items-end gap-[3px] h-[18px]" title={`Mic level: ${micLevel}%`}>
                {Array.from({ length: meterSegments }).map((_, idx) => {
                  const lit = idx < litSegments;
                  const hot = idx >= meterSegments - 2;
                  const heightPx = 5 + Math.round((idx / (meterSegments - 1)) * 12);
                  return (
                    <span
                      key={idx}
                      style={{ height: `${heightPx}px` }}
                      className={`w-[4.5px] rounded-[2px] transition-colors duration-[100ms] ${
                        lit
                          ? hot
                            ? 'bg-[#FDE68A]'
                            : 'bg-gradient-to-t from-[#818CF8] to-[#60A5FA]'
                          : 'bg-[#2C3757]'
                      }`}
                    />
                  );
                })}
              </div>

              <span className="text-[11.5px] text-[#718096] ml-auto">
                AI correction{' '}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      textProcessing: {
                        ...settings.textProcessing,
                        enabled: !settings.textProcessing.enabled,
                      },
                    })
                  }
                  className={`font-semibold cursor-pointer hover:underline ${
                    settings.textProcessing.enabled ? 'text-[#86EFAC]' : 'text-[#A5B0C5]'
                  }`}
                >
                  {settings.textProcessing.enabled ? 'ON' : 'OFF'}
                </button>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Inline error banner (soft red) */}
      {status === 'error' && statusError && (
        <div
          role="alert"
          className="flex items-center gap-3 bg-[#FCA5A5]/[0.09] border border-[#FCA5A5]/35 rounded-2xl px-4 py-3 text-[13px] text-[#FCA5A5]"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span className="flex-1">{statusError}</span>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FCA5A5]/15 hover:bg-[#FCA5A5]/25 text-[#FCA5A5] text-[12px] font-semibold cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Try again
          </button>
        </div>
      )}

      {/* Hero: Raw vs Corrected Comparison */}
      <section
        className={`grid gap-4 flex-1 min-h-[210px] ${
          settings.textProcessing.showRawAndCorrected ? 'grid-cols-2 max-md:grid-cols-1' : 'grid-cols-1'
        }`}
      >
        {/* Raw Transcript Card */}
        {settings.textProcessing.showRawAndCorrected && (
          <div className="flex flex-col bg-[#1B2138] border border-[#A5B4FC]/10 hover:border-[#A5B4FC]/24 rounded-2xl p-5 transition-[transform,border-color] duration-[160ms] ease-out hover:-translate-y-0.5">
            <div className="flex items-center gap-2.5 mb-3">
              <span className="text-[11px] font-semibold tracking-[0.13em] uppercase text-[#718096]">
                Raw transcript
              </span>
              <span className="text-[11px] font-semibold rounded-full px-2.5 py-0.5 bg-[#718096]/18 text-[#A5B0C5]">
                Original
              </span>
              {diff.removedCount > 0 && status !== 'processing' && rawText && (
                <span className="ml-auto text-[11px] font-mono-tabular text-[#F9A8D4]">
                  {diff.removedCount} removed
                </span>
              )}
            </div>

            <div className="flex-1 text-[15.5px] leading-[1.68] text-[#A5B0C5] min-h-[86px]">
              {status === 'processing' && !rawText ? (
                <div className="space-y-2.5 pt-1">
                  <div className="h-4 w-11/12 rounded-md anim-shimmer" />
                  <div className="h-4 w-4/5 rounded-md anim-shimmer" />
                  <div className="h-4 w-2/3 rounded-md anim-shimmer" />
                </div>
              ) : !rawText ? (
                <div className="text-[14px] text-[#718096] leading-relaxed">
                  {settings.mode === 'offline' ? (
                    <div className="space-y-2">
                      <p>
                        Offline mode uses local rule-based cleanup. Browser previews cannot run native Whisper weights, so test cleanup below with a raw sample:
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={manualDraft}
                          onChange={(e) => setManualDraft(e.target.value)}
                          placeholder='e.g. um aaj main main office ja raha hoon you know'
                          className="flex-1 bg-[#12152A] border border-[#A5B4FC]/18 rounded-lg px-3 py-1.5 text-[13px] text-[#F8FAFC] placeholder-[#718096] outline-none focus:border-[#818CF8]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (manualDraft.trim() && onLoadQuickOfflineDemo) {
                              onLoadQuickOfflineDemo(manualDraft.trim());
                              setManualDraft('');
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#818CF8]/18 border border-[#A5B4FC]/25 text-[#A5B4FC] text-[12px] font-semibold hover:bg-[#818CF8]/28 cursor-pointer shrink-0"
                        >
                          Clean
                        </button>
                      </div>
                    </div>
                  ) : (
                    <span>Your exact spoken words appear here and are never overwritten.</span>
                  )}
                </div>
              ) : (
                <p>
                  {diff.rawTokens.map((tok, i) => (
                    <span key={i}>
                      {tok.kind === 'removed' ? (
                        <span className="bg-[#F9A8D4]/13 text-[#F9A8D4] rounded px-1 line-through decoration-[1.5px]">
                          {tok.text}
                        </span>
                      ) : (
                        tok.text
                      )}
                      {i < diff.rawTokens.length - 1 ? ' ' : ''}
                    </span>
                  ))}
                </p>
              )}
            </div>

            <div className="flex items-center gap-3 mt-4 pt-3 border-t border-[#A5B4FC]/[0.07]">
              <div className="flex items-center gap-3 text-[11.5px] text-[#718096]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[3px] bg-[#F9A8D4]/45" />
                  Removed filler
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyRawClick}
                disabled={!rawText}
                className={`ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12.5px] font-semibold min-h-[38px] border transition-[background,transform,color,border-color] duration-[130ms] active:scale-[0.97] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  copiedRaw
                    ? 'bg-[#86EFAC]/14 border-[#86EFAC]/40 text-[#86EFAC]'
                    : 'bg-[#818CF8]/10 border-[#A5B4FC]/22 text-[#A5B4FC] hover:bg-[#818CF8]/18 hover:text-white'
                }`}
              >
                {copiedRaw ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedRaw ? 'Copied' : 'Copy raw'}
              </button>
            </div>
          </div>
        )}

        {/* Corrected Text Card */}
        <div className="flex flex-col bg-[#202943] border border-[#F9A8D4]/26 hover:border-[#F9A8D4]/45 rounded-2xl p-5 transition-[transform,border-color] duration-[160ms] ease-out hover:-translate-y-0.5">
          <div className="flex items-center gap-2.5 mb-3">
            <span className="text-[11px] font-semibold tracking-[0.13em] uppercase text-[#F9A8D4]">
              Corrected text
            </span>
            <span className="text-[11px] font-semibold rounded-full px-2.5 py-0.5 bg-[#F9A8D4]/14 text-[#F9A8D4] inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {settings.mode === 'offline' ? 'Rule-based' : settings.textProcessing.enabled ? 'AI cleaned' : 'Off'}
            </span>
            {rawText && status !== 'processing' && diff.unchanged && (
              <span className="ml-auto text-[11px] font-semibold text-[#86EFAC] bg-[#86EFAC]/12 rounded-full px-2.5 py-0.5">
                No changes needed
              </span>
            )}
            {rawText && status !== 'processing' && !diff.unchanged && diff.fixedCount > 0 && (
              <span className="ml-auto text-[11px] font-mono-tabular text-[#FDE68A]">
                {diff.fixedCount} refined
              </span>
            )}
          </div>

          <div className="flex-1 text-[16px] leading-[1.68] text-[#F8FAFC] min-h-[86px]">
            {status === 'processing' ? (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[#FDE68A] mb-2">
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-[#FDE68A]/25 border-t-[#FDE68A] animate-spin" />
                  No added words · Preserving names & numbers
                </div>
                <div className="h-4 w-full rounded-md anim-shimmer" />
                <div className="h-4 w-5/6 rounded-md anim-shimmer" />
              </div>
            ) : !correctedText ? (
              <p className="text-[14px] text-[#718096] leading-relaxed">
                Clean, punctuated text ready to paste appears here. Names, numbers, dates, and meaning stay untouched.
              </p>
            ) : (
              <p>
                {diff.correctedTokens.map((tok, i) => (
                  <span key={i}>
                    {tok.kind === 'changed' ? (
                      <span className="bg-[#FDE68A]/16 text-[#FDE68A] rounded px-1 font-semibold">
                        {tok.text}
                      </span>
                    ) : (
                      tok.text
                    )}
                    {i < diff.correctedTokens.length - 1 ? ' ' : ''}
                  </span>
                ))}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 mt-4 pt-3 border-t border-[#A5B4FC]/[0.08] flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#718096]">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#FDE68A]/55" />
              Fixed
            </span>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={onUndoLastPaste}
                disabled={!canUndoPaste}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] text-[12.5px] font-semibold min-h-[38px] bg-[#818CF8]/10 border border-[#A5B4FC]/20 text-[#A5B4FC] hover:bg-[#818CF8]/18 hover:text-white transition-[background,transform] duration-[130ms] active:scale-[0.97] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Undo paste
              </button>
              <button
                type="button"
                onClick={handlePasteClick}
                disabled={!correctedText}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-[12.5px] font-semibold min-h-[38px] transition-[background,transform,box-shadow,color] duration-[130ms] active:scale-[0.97] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  pastedDone
                    ? 'bg-[#86EFAC]/16 border border-[#86EFAC]/45 text-[#86EFAC]'
                    : 'bg-gradient-to-br from-[#818CF8] to-[#6366F1] text-white shadow-[0_8px_22px_rgba(99,102,241,0.36)] hover:shadow-[0_11px_26px_rgba(99,102,241,0.5)] hover:-translate-y-0.5'
                }`}
              >
                {pastedDone ? <Check className="w-3.5 h-3.5" /> : <ClipboardPaste className="w-3.5 h-3.5" />}
                {pastedDone ? 'Copied & pasted' : 'Paste corrected'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Paste target scratchpad so users can verify paste + undo live inside the browser */}
      {lastPasteTargetText !== '' && (
        <div className="bg-[#171B2B]/90 border border-[#A5B4FC]/10 rounded-xl px-4 py-2.5 flex items-start gap-3">
          <span className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#718096] pt-1 shrink-0">
            Paste test
          </span>
          <textarea
            ref={pasteBoxRef}
            readOnly
            value={lastPasteTargetText}
            rows={1}
            aria-label="Paste preview target"
            className="flex-1 bg-transparent text-[13px] text-[#DCE4F7] resize-none outline-none leading-relaxed"
          />
        </div>
      )}

      {/* Compact bottom status bar */}
      <footer className="flex items-center gap-5 px-4 py-2.5 bg-[#171B2B]/85 border border-[#A5B4FC]/[0.08] rounded-[13px] text-[12px] text-[#718096] flex-wrap">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          Duration:{' '}
          <b className="font-mono-tabular text-[#A5B0C5] font-semibold">
            {status === 'recording' ? formatTimer(durationMs) : lastDurationMs > 0 ? formatTimer(lastDurationMs) : '00:00'}
          </b>
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap max-w-[200px] truncate">
          Mic: <b className="text-[#A5B0C5] font-semibold truncate">{activeMicLabel}</b>
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          Mode:{' '}
          <b className="text-[#A5B0C5] font-semibold capitalize">{settings.mode}</b>
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          Engine:{' '}
          <b className="font-mono-tabular text-[#A5B0C5] font-semibold">
            {lastModelUsed || (settings.mode === 'offline' ? 'Rule-based' : settings.provider === 'google' ? settings.googleTranscribeModel : settings.openaiModel)}
          </b>
        </span>
        <button
          type="button"
          onClick={() => onUpdateSettings({ saveHistory: !settings.saveHistory })}
          className="inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:text-[#F8FAFC] transition-colors"
        >
          Save history:{' '}
          <b className={`font-semibold ${settings.saveHistory ? 'text-[#86EFAC]' : 'text-[#A5B0C5]'}`}>
            {settings.saveHistory ? 'ON' : 'OFF'}
          </b>
        </button>
        {status === 'success' && (
          <span className="ml-auto inline-flex items-center gap-1.5 text-[#86EFAC] font-semibold whitespace-nowrap">
            <Check className="w-3.5 h-3.5" />
            Ready
          </span>
        )}
      </footer>
    </div>
  );
}
