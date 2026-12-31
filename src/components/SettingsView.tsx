import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  ExternalLink,
  HardDrive,
  Keyboard,
  Mic,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { AppSettings, HotkeyConfig, Language, Provider } from '../types';
import { GEMINI_CORRECTION_MODELS, LANGUAGE_LABELS } from '../types';
import { hotkeyKeys, parseHotkeyEvent } from '../utils/hotkey';
import { downloadWindowsReadme } from '../utils/readmeExport';
import type { MicDevice } from '../hooks/useAudioRecorder';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  devices: MicDevice[];
  micLevel: number;
  isTestingMic: boolean;
  onToggleMicTest: () => void;
  serverConfigured: boolean;
  onRequestOfflineModel: (pack?: 'english' | 'multilingual') => void;
  onNotify: (text: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`w-[48px] h-[27px] rounded-full relative shrink-0 transition-colors duration-200 cursor-pointer ${
        checked ? 'bg-gradient-to-br from-[#818CF8] to-[#6366F1]' : 'bg-[#2C3757]'
      }`}
    >
      <span
        className={`absolute top-[3px] left-[3px] w-[21px] h-[21px] rounded-full transition-transform duration-200 ${
          checked ? 'translate-x-[21px] bg-white' : 'translate-x-0 bg-[#C7D2FE]'
        }`}
      />
    </button>
  );
}

export function SettingsView({
  settings,
  onUpdateSettings,
  devices,
  micLevel,
  isTestingMic,
  onToggleMicTest,
  serverConfigured,
  onRequestOfflineModel,
  onNotify,
}: SettingsViewProps) {
  const [capturingHotkey, setCapturingHotkey] = useState(false);
  const [hotkeyError, setHotkeyError] = useState<string | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Hotkey capture listener inside Settings
  useEffect(() => {
    if (!capturingHotkey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingHotkey(false);
        return;
      }
      const parsed = parseHotkeyEvent(e);
      if (parsed.ignored) return;
      if (parsed.error) {
        setHotkeyError(parsed.error);
        setCapturingHotkey(false);
        onNotify(parsed.error, 'warning');
        return;
      }
      if (parsed.config) {
        setHotkeyError(null);
        setCapturingHotkey(false);
        onUpdateSettings({ startHotkey: parsed.config as HotkeyConfig });
        onNotify('Start hotkey updated and saved.', 'success');
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingHotkey, onNotify, onUpdateSettings]);

  const handleTestConnection = async () => {
    setTestingConn(true);
    setConnResult(null);
    try {
      const res = await fetch('/api/test-connection', { method: 'POST' });
      const data = (await res.json()) as { ok?: boolean; message?: string; model?: string };
      if (res.ok && data.ok) {
        setConnResult({ ok: true, text: `Connected to ${data.model || 'Gemini'} successfully.` });
        onNotify('Online connection verified.', 'success');
      } else {
        setConnResult({ ok: false, text: data.message || 'Connection failed.' });
        onNotify(data.message || 'Connection failed.', 'error');
      }
    } catch {
      setConnResult({ ok: false, text: 'Could not reach server. Check your connection.' });
    } finally {
      setTestingConn(false);
    }
  };

  const setTP = (patch: Partial<AppSettings['textProcessing']>) => {
    onUpdateSettings({
      textProcessing: {
        ...settings.textProcessing,
        ...patch,
      },
    });
  };

  const hkParts = hotkeyKeys(settings.startHotkey);
  const meterSegments = 12;
  const litSegments = Math.round((micLevel / 100) * meterSegments);

  return (
    <div className="flex flex-col gap-4 h-full min-h-0 overflow-y-auto pr-1 pb-4 anim-screen">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[25px] font-bold tracking-[-0.015em] text-[#F8FAFC] leading-tight">
            Settings
          </h1>
          <p className="text-[13.5px] text-[#A5B0C5] mt-1">
            Everything saves automatically on this device.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            downloadWindowsReadme();
            onNotify('Downloaded Alex-Windows-README.txt', 'success');
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[11px] text-[12.5px] font-semibold bg-[#818CF8]/12 border border-[#A5B4FC]/25 text-[#A5B4FC] hover:bg-[#818CF8]/22 hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          Download README
        </button>
      </header>

      <div className="grid grid-cols-2 max-xl:grid-cols-1 gap-4">
        {/* Column 1 */}
        <div className="flex flex-col gap-4">
          {/* AI & Providers */}
          <section className="bg-[#202943] border border-[#A5B4FC]/10 rounded-2xl p-5">
            <span className="block text-[11px] font-semibold tracking-[0.13em] uppercase text-[#718096] mb-3.5">
              AI & Online Providers
            </span>

            <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-3 mb-4">
              {([
                {
                  id: 'google' as Provider,
                  badge: 'G',
                  badgeClass: 'bg-gradient-to-br from-[#60A5FA] to-[#6366F1]',
                  name: 'Google (Gemini)',
                  desc: 'Wired to server proxy here. Best for Indian English & Hinglish.',
                },
                {
                  id: 'openai' as Provider,
                  badge: 'O',
                  badgeClass: 'bg-gradient-to-br from-[#F9A8D4] to-[#818CF8]',
                  name: 'OpenAI (ChatGPT)',
                  desc: 'Configurable for the Windows build. Free tier limits apply.',
                },
              ]).map((prov) => {
                const selected = settings.provider === prov.id;
                return (
                  <button
                    key={prov.id}
                    type="button"
                    onClick={() => onUpdateSettings({ provider: prov.id })}
                    className={`text-left rounded-[14px] p-3.5 border-[1.5px] transition-[border-color,background,transform] duration-[160ms] cursor-pointer hover:-translate-y-0.5 ${
                      selected
                        ? 'border-[#818CF8] bg-[#818CF8]/12'
                        : 'border-[#A5B4FC]/14 bg-[#1B2138] hover:border-[#A5B4FC]/35'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 mb-2">
                      <span className={`w-7 h-7 rounded-[8px] grid place-items-center text-[13px] font-bold text-white shrink-0 ${prov.badgeClass}`}>
                        {prov.badge}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#F8FAFC]">{prov.name}</span>
                      <span
                        className={`ml-auto w-[18px] h-[18px] rounded-full border-2 grid place-items-center shrink-0 ${
                          selected ? 'border-[#818CF8]' : 'border-[#334155]'
                        }`}
                      >
                        {selected && <span className="w-2 h-2 rounded-full bg-[#818CF8]" />}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#A5B0C5] leading-relaxed">{prov.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Editable model names */}
            <div className="space-y-3 mb-4">
              {settings.provider === 'google' ? (
                <>
                  <div>
                    <div className="flex items-center mb-1.5">
                      <label htmlFor="google-transcribe-model" className="text-[12.5px] font-semibold text-[#A5B0C5]">
                        Speech model name
                      </label>
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto inline-flex items-center gap-1 text-[12px] font-semibold text-[#60A5FA] hover:underline"
                      >
                        Get Google key <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <input
                      id="google-transcribe-model"
                      type="text"
                      value={settings.googleTranscribeModel}
                      onChange={(e) => onUpdateSettings({ googleTranscribeModel: e.target.value })}
                      className="w-full bg-[#12152A] border border-[#A5B4FC]/18 rounded-[11px] px-3.5 py-2.5 text-[13px] font-mono-tabular text-[#F8FAFC] outline-none focus:border-[#818CF8]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="google-correction-model" className="text-[12.5px] font-semibold text-[#A5B0C5]">
                        Correction model
                      </label>
                      <span className="text-[11px] font-medium text-[#86EFAC]">
                        Lightweight default
                      </span>
                    </div>
                    <select
                      id="google-correction-model"
                      value={
                        GEMINI_CORRECTION_MODELS.some((m) => m.id === settings.googleCorrectionModel)
                          ? settings.googleCorrectionModel
                          : '__custom__'
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val !== '__custom__') {
                          onUpdateSettings({ googleCorrectionModel: val });
                        } else {
                          const input = document.getElementById('google-correction-custom-input');
                          input?.focus();
                        }
                      }}
                      className="w-full bg-[#12152A] border border-[#A5B4FC]/18 rounded-[11px] px-3.5 py-2.5 text-[13px] text-[#F8FAFC] outline-none focus:border-[#818CF8] cursor-pointer mb-2"
                    >
                      {GEMINI_CORRECTION_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label} — {m.description}
                        </option>
                      ))}
                      <option value="__custom__">Custom Gemini model ID...</option>
                    </select>
                    <input
                      id="google-correction-custom-input"
                      type="text"
                      aria-label="Custom correction model name"
                      value={settings.googleCorrectionModel}
                      onChange={(e) => onUpdateSettings({ googleCorrectionModel: e.target.value })}
                      placeholder="e.g. gemini-3.5-flash-lite"
                      className="w-full bg-[#12152A] border border-[#A5B4FC]/14 rounded-[11px] px-3.5 py-2 text-[12.5px] font-mono-tabular text-[#A5B0C5] outline-none focus:border-[#818CF8]"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <div className="flex items-center mb-1.5">
                    <label htmlFor="openai-model" className="text-[12.5px] font-semibold text-[#A5B0C5]">
                      OpenAI model name
                    </label>
                    <a
                      href="https://platform.openai.com/api-keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto inline-flex items-center gap-1 text-[12px] font-semibold text-[#60A5FA] hover:underline"
                    >
                      Get OpenAI key <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <input
                    id="openai-model"
                    type="text"
                    value={settings.openaiModel}
                    onChange={(e) => onUpdateSettings({ openaiModel: e.target.value })}
                    className="w-full bg-[#12152A] border border-[#A5B4FC]/18 rounded-[11px] px-3.5 py-2.5 text-[13px] font-mono-tabular text-[#F8FAFC] outline-none focus:border-[#818CF8]"
                  />
                </div>
              )}
            </div>

            {/* Security notice replacing browser API key inputs */}
            <div className="flex items-start gap-2.5 bg-[#12152A] border border-[#A5B4FC]/12 rounded-xl px-3.5 py-3 text-[12px] text-[#A5B0C5] leading-relaxed mb-3.5">
              <ShieldCheck className="w-4 h-4 text-[#86EFAC] shrink-0 mt-0.5" />
              <span>
                Online calls in this web preview use the secure server proxy ({serverConfigured ? <b className="text-[#86EFAC]">key configured</b> : <b className="text-[#FCA5A5]">key missing</b>}) so no API key is ever entered or stored in your browser. On Windows, <b className="text-[#F8FAFC]">Alex.exe</b> stores your own Google or OpenAI key encrypted in Windows Credential Manager.
              </span>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testingConn}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] text-[12.5px] font-semibold bg-[#818CF8]/14 border border-[#A5B4FC]/25 text-[#A5B4FC] hover:bg-[#818CF8]/22 hover:text-white cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingConn ? 'animate-spin' : ''}`} />
                Test connection
              </button>
              {connResult && (
                <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${connResult.ok ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}`}>
                  {connResult.ok ? <Check className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                  {connResult.text}
                </span>
              )}
            </div>
          </section>

          {/* Text Processing */}
          <section className="bg-[#202943] border border-[#A5B4FC]/10 rounded-2xl p-5">
            <span className="block text-[11px] font-semibold tracking-[0.13em] uppercase text-[#718096] mb-2">
              Speed & Text Processing
            </span>

            <div className="flex items-center gap-3 py-2.5">
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-semibold text-[#F8FAFC]">Fast mode</div>
                <div className="text-[12px] text-[#718096] mt-0.5">
                  Smaller audio upload and instant streaming so text appears fast.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.speedMode === 'fast'}
                onChange={(v) => onUpdateSettings({ speedMode: v ? 'fast' : 'accurate' })}
                label="Fast mode"
              />
            </div>

            <div className="flex items-center gap-3 py-2.5 border-t border-[#A5B4FC]/[0.08]">
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-semibold text-[#F8FAFC]">Instant cleanup (0 ms)</div>
                <div className="text-[12px] text-[#718096] mt-0.5">
                  Skip second AI call and use instant rule-based cleanup after speech-to-text.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.instantCleanup}
                onChange={(v) => onUpdateSettings({ instantCleanup: v })}
                label="Instant cleanup"
              />
            </div>

            {[
              {
                title: 'AI correction',
                desc: 'Clean grammar and punctuation without adding words.',
                checked: settings.textProcessing.enabled,
                onChange: (v: boolean) => setTP({ enabled: v }),
              },
              {
                title: 'Fix punctuation',
                desc: 'Add commas, periods, and Devanagari danda (।).',
                checked: settings.textProcessing.punctuation,
                onChange: (v: boolean) => setTP({ punctuation: v }),
              },
              {
                title: 'Fix capitalization',
                desc: 'Capitalize sentence starts and proper nouns.',
                checked: settings.textProcessing.capitalization,
                onChange: (v: boolean) => setTP({ capitalization: v }),
              },
              {
                title: 'Remove fillers & repeats',
                desc: 'Drop "um", "uh", "you know", and accidental duplicates.',
                checked: settings.textProcessing.removeFillers,
                onChange: (v: boolean) => setTP({ removeFillers: v }),
              },
              {
                title: 'Preserve names, numbers & dates',
                desc: 'Never change technical terms, dates, or meaning.',
                checked: settings.textProcessing.preserveEntities,
                onChange: (v: boolean) => setTP({ preserveEntities: v }),
              },
              {
                title: 'Show raw & corrected side by side',
                desc: 'Always keep the exact raw transcript visible.',
                checked: settings.textProcessing.showRawAndCorrected,
                onChange: (v: boolean) => setTP({ showRawAndCorrected: v }),
              },
            ].map((row) => (
              <div
                key={row.title}
                className="flex items-center gap-3 py-2.5 border-t border-[#A5B4FC]/[0.08]"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#F8FAFC]">{row.title}</div>
                  <div className="text-[12px] text-[#718096] mt-0.5">{row.desc}</div>
                </div>
                <ToggleSwitch checked={row.checked} onChange={row.onChange} label={row.title} />
              </div>
            ))}
          </section>
        </div>

        {/* Column 2 */}
        <div className="flex flex-col gap-4">
          {/* Recording & Hotkeys */}
          <section className="bg-[#202943] border border-[#A5B4FC]/10 rounded-2xl p-5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.13em] uppercase text-[#718096] mb-3">
              <Keyboard className="w-3.5 h-3.5" />
              Recording & Hotkeys
            </span>

            {/* Start hotkey editor */}
            <div className="flex items-center gap-3 py-2.5">
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-semibold text-[#F8FAFC]">Start listening hotkey</div>
                <div className="text-[12px] text-[#718096] mt-0.5">
                  Ctrl/Alt/Shift/Win + A–Z/0–9, or F1–F12.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHotkeyError(null);
                  setCapturingHotkey((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 rounded-[11px] px-3 py-2 min-h-[42px] border-[1.5px] transition-colors cursor-pointer shrink-0 ${
                  capturingHotkey
                    ? 'bg-[#FDE68A]/10 border-[#FDE68A] border-solid'
                    : 'bg-[#12152A] border-[#A5B4FC]/30 border-dashed hover:border-[#A5B4FC]/60'
                }`}
              >
                {capturingHotkey ? (
                  <span className="text-[12px] font-semibold text-[#FDE68A]">Press keys...</span>
                ) : (
                  hkParts.map((k, i) => <kbd key={`${k}-${i}`}>{k}</kbd>)
                )}
              </button>
            </div>

            {hotkeyError && (
              <p className="text-[12px] text-[#FCA5A5] bg-[#FCA5A5]/[0.08] border border-[#FCA5A5]/25 rounded-lg px-3 py-2 mb-2">
                {hotkeyError}
              </p>
            )}

            {/* Stop hotkey */}
            <div className="flex items-center gap-3 py-2.5 border-t border-[#A5B4FC]/[0.08]">
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-semibold text-[#F8FAFC]">Stop & paste hotkey</div>
                <div className="text-[12px] text-[#718096] mt-0.5">
                  Initial Alt release is ignored. Repeating Start also stops.
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 bg-[#12152A] border border-[#A5B4FC]/18 rounded-[10px] px-3 py-2 shrink-0">
                <kbd>Alt</kbd>
                <span className="text-[11.5px] text-[#718096]">tap</span>
              </div>
            </div>

            {/* Mic picker + level check */}
            <div className="pt-3 mt-1 border-t border-[#A5B4FC]/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor="settings-mic-select" className="text-[13px] font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-[#A5B4FC]" />
                  Microphone
                </label>
                <button
                  type="button"
                  onClick={onToggleMicTest}
                  className="text-[12px] font-semibold text-[#A5B4FC] hover:text-white cursor-pointer"
                >
                  {isTestingMic ? 'Stop test' : 'Test level'}
                </button>
              </div>
              <select
                id="settings-mic-select"
                value={settings.selectedMicId}
                onChange={(e) => onUpdateSettings({ selectedMicId: e.target.value })}
                className="w-full bg-[#12152A] border border-[#A5B4FC]/18 rounded-[11px] px-3 py-2.5 text-[13px] text-[#F8FAFC] outline-none focus:border-[#818CF8] cursor-pointer"
              >
                <option value="default">Default Microphone</option>
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-3">
                <div className="flex items-end gap-[3px] h-[18px] flex-1">
                  {Array.from({ length: meterSegments }).map((_, idx) => {
                    const lit = idx < litSegments;
                    const hot = idx >= meterSegments - 2;
                    return (
                      <span
                        key={idx}
                        style={{ height: `${5 + Math.round((idx / (meterSegments - 1)) * 12)}px` }}
                        className={`flex-1 max-w-[14px] rounded-[2px] transition-colors duration-[100ms] ${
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
                <span className="font-mono-tabular text-[11.5px] text-[#718096] w-9 text-right">
                  {micLevel}%
                </span>
              </div>
            </div>
          </section>

          {/* General & Desktop Preferences */}
          <section className="bg-[#202943] border border-[#A5B4FC]/10 rounded-2xl p-5">
            <span className="block text-[11px] font-semibold tracking-[0.13em] uppercase text-[#718096] mb-2">
              General
            </span>

            <div className="flex items-center gap-3 py-2.5">
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-semibold text-[#F8FAFC]">Default language</div>
                <div className="text-[12px] text-[#718096] mt-0.5">Saved for your next dictation.</div>
              </div>
              <select
                aria-label="Default language"
                value={settings.language}
                onChange={(e) => onUpdateSettings({ language: e.target.value as Language })}
                className="bg-[#12152A] border border-[#A5B4FC]/18 rounded-[10px] px-3 py-2 text-[12.5px] text-[#F8FAFC] outline-none focus:border-[#818CF8] cursor-pointer"
              >
                {(['auto', 'english', 'hinglish', 'hindi'] as Language[]).map((lang) => (
                  <option key={lang} value={lang}>
                    {LANGUAGE_LABELS[lang]}
                  </option>
                ))}
              </select>
            </div>

            {[
              {
                title: 'Auto-switch to Offline',
                desc: 'Switch automatically if internet stops.',
                checked: settings.autoSwitchOffline,
                onChange: (v: boolean) => onUpdateSettings({ autoSwitchOffline: v }),
              },
              {
                title: 'Show floating pill',
                desc: 'Display the compact live waveform pill.',
                checked: settings.showFloatingPill,
                onChange: (v: boolean) => onUpdateSettings({ showFloatingPill: v }),
              },
              {
                title: 'Minimize to system tray',
                desc: 'Desktop setting for Windows Alex.exe.',
                checked: settings.minimizeToTray,
                onChange: (v: boolean) => onUpdateSettings({ minimizeToTray: v }),
              },
              {
                title: 'Start with Windows',
                desc: 'Desktop setting for Windows Alex.exe.',
                checked: settings.startWithWindows,
                onChange: (v: boolean) => onUpdateSettings({ startWithWindows: v }),
              },
              {
                title: 'Reduce motion',
                desc: 'Minimize pulses and transitions.',
                checked: settings.reduceMotion,
                onChange: (v: boolean) => onUpdateSettings({ reduceMotion: v }),
              },
            ].map((row) => (
              <div
                key={row.title}
                className="flex items-center gap-3 py-2.5 border-t border-[#A5B4FC]/[0.08]"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#F8FAFC]">{row.title}</div>
                  <div className="text-[12px] text-[#718096] mt-0.5">{row.desc}</div>
                </div>
                <ToggleSwitch checked={row.checked} onChange={row.onChange} label={row.title} />
              </div>
            ))}
          </section>

          {/* History & Storage (inspired by Handy & PipeVoice) */}
          <section className="bg-[#202943] border border-[#A5B4FC]/10 rounded-2xl p-5">
            <span className="block text-[11px] font-semibold tracking-[0.13em] uppercase text-[#718096] mb-2">
              History & Storage
            </span>

            <div className="flex items-center gap-3 py-2.5">
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-semibold text-[#F8FAFC]">Save dictation history</div>
                <div className="text-[12px] text-[#718096] mt-0.5">
                  Turn off for zero storage. Audio is never saved either way.
                </div>
              </div>
              <ToggleSwitch
                checked={settings.saveHistory}
                onChange={(v) => onUpdateSettings({ saveHistory: v })}
                label="Save dictation history"
              />
            </div>

            {settings.saveHistory && (
              <>
                <div className="flex items-center gap-3 py-2.5 border-t border-[#A5B4FC]/[0.08]">
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-semibold text-[#F8FAFC]">Max saved entries</div>
                    <div className="text-[12px] text-[#718096] mt-0.5">
                      Older entries auto-remove when full.
                    </div>
                  </div>
                  <select
                    aria-label="Max saved entries"
                    value={settings.historyLimit}
                    onChange={(e) =>
                      onUpdateSettings({
                        historyLimit: Number(e.target.value) as 25 | 50 | 100 | 200,
                      })
                    }
                    className="bg-[#12152A] border border-[#A5B4FC]/18 rounded-[10px] px-3 py-2 text-[12.5px] font-mono-tabular text-[#F8FAFC] outline-none focus:border-[#818CF8] cursor-pointer"
                  >
                    <option value={25}>25 (tiny)</option>
                    <option value={50}>50 (default)</option>
                    <option value={100}>100</option>
                    <option value={200}>200</option>
                  </select>
                </div>

                <div className="flex items-center gap-3 py-2.5 border-t border-[#A5B4FC]/[0.08]">
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-semibold text-[#F8FAFC]">Auto-delete old history</div>
                    <div className="text-[12px] text-[#718096] mt-0.5">
                      Clear older transcripts automatically to keep storage clean.
                    </div>
                  </div>
                  <select
                    aria-label="Auto-delete old history"
                    value={settings.historyRetention}
                    onChange={(e) =>
                      onUpdateSettings({
                        historyRetention: e.target.value as AppSettings['historyRetention'],
                      })
                    }
                    className="bg-[#12152A] border border-[#A5B4FC]/18 rounded-[10px] px-3 py-2 text-[12.5px] text-[#F8FAFC] outline-none focus:border-[#818CF8] cursor-pointer"
                  >
                    <option value="1d">After 24 hours</option>
                    <option value="7d">After 7 days</option>
                    <option value="30d">After 30 days</option>
                    <option value="never">Never</option>
                  </select>
                </div>
              </>
            )}
          </section>

          {/* Offline Mode & Windows Packaging */}
          <section className="bg-[#202943] border border-[#A5B4FC]/10 rounded-2xl p-5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.13em] uppercase text-[#718096] mb-3">
              <HardDrive className="w-3.5 h-3.5" />
              Offline Mode
            </span>

            <div className="space-y-2.5 mb-3">
              {/* Lightweight English Offline Pack */}
              <div className="flex items-center justify-between gap-3 bg-[#1B2138] border border-[#A5B4FC]/14 rounded-xl px-4 py-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#F8FAFC] truncate">
                    English Offline <span className="text-[11px] font-semibold text-[#86EFAC] ml-1">Recommended</span>
                  </div>
                  <div className="text-[12px] text-[#718096] font-mono-tabular">
                    {settings.offlineModel.englishModelName} · {settings.offlineModel.englishSizeLabel} · Online & Offline
                  </div>
                </div>
                {settings.offlineModel.englishDownloaded ? (
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#86EFAC] bg-[#86EFAC]/12 rounded-full px-2.5 py-1 shrink-0">
                    <Check className="w-3.5 h-3.5" />
                    Ready
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRequestOfflineModel('english')}
                    className="px-3 py-1.5 rounded-lg text-[12px] font-semibold text-white bg-gradient-to-br from-[#818CF8] to-[#6366F1] cursor-pointer shrink-0"
                  >
                    Enable
                  </button>
                )}
              </div>

              {/* Optional Hindi / Hinglish Multilingual Pack */}
              <div className="flex items-center justify-between gap-3 bg-[#1B2138]/75 border border-[#A5B4FC]/10 rounded-xl px-4 py-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-[#F8FAFC] truncate">
                    Hindi & Multilingual Pack <span className="text-[11px] font-medium text-[#718096] ml-1">Optional</span>
                  </div>
                  <div className="text-[12px] text-[#718096] font-mono-tabular">
                    {settings.offlineModel.multilingualModelName} · {settings.offlineModel.multilingualSizeLabel} · Online & Offline
                  </div>
                </div>
                {settings.offlineModel.multilingualDownloaded ? (
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#86EFAC] bg-[#86EFAC]/12 rounded-full px-2.5 py-1 shrink-0">
                    <Check className="w-3.5 h-3.5" />
                    Ready
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRequestOfflineModel('multilingual')}
                    className="px-3 py-1.5 rounded-lg text-[12px] font-semibold text-[#A5B4FC] bg-[#818CF8]/14 border border-[#A5B4FC]/25 hover:bg-[#818CF8]/22 cursor-pointer shrink-0"
                  >
                    Download
                  </button>
                )}
              </div>
            </div>

            <p className="text-[12px] text-[#718096] leading-relaxed mb-2">
              English always works both <b className="text-[#A5B0C5]">Online & Offline</b> ({settings.offlineModel.englishSizeLabel}). For Hindi & Hinglish, you can use <b className="text-[#A5B0C5]">Online</b> anytime or download the <b className="text-[#A5B0C5]">{settings.offlineModel.multilingualSizeLabel}</b> pack so Hindi works both Online & Offline too.
            </p>
            <p className="text-[12px] text-[#718096] leading-relaxed">
              Native Windows <b className="text-[#A5B0C5]">Alex.exe</b> cannot be compiled inside this Linux web environment. Use <b className="text-[#A5B0C5]">Download README</b> above for the exact single-file publish command and honest list of Windows-only behaviors to test on a Windows 10/11 PC.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
