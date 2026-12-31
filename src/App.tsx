import { useCallback, useEffect, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { FloatingPill } from './components/FloatingPill';
import { Toast } from './components/Toast';
import { OfflineDownloadModal, type OfflinePackType } from './components/OfflineDownloadModal';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { runOfflineRuleCleanup } from './utils/offlineCleanup';
import { matchesHotkey } from './utils/hotkey';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type DictationEntry,
  type HistoryRetention,
  type Language,
  type NavTab,
  type RecordingStatus,
  type ToastMessage,
} from './types';

function pruneHistory(
  items: DictationEntry[],
  limit: number,
  retention: HistoryRetention
): DictationEntry[] {
  const now = Date.now();
  const maxAgeMs =
    retention === '1d'
      ? 86_400_000
      : retention === '7d'
        ? 7 * 86_400_000
        : retention === '30d'
          ? 30 * 86_400_000
          : null;

  const filtered = maxAgeMs
    ? items.filter((item) => now - item.createdAt <= maxAgeMs)
    : items;
  return filtered.slice(0, limit);
}

const STORAGE_SETTINGS_KEY = 'alex_settings_v1';
const STORAGE_HISTORY_KEY = 'alex_history_v1';

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      speedMode: parsed.speedMode === 'accurate' ? 'accurate' : 'fast',
      instantCleanup: Boolean(parsed.instantCleanup ?? false),
      saveHistory: parsed.saveHistory !== undefined ? Boolean(parsed.saveHistory) : true,
      historyLimit: ([25, 50, 100, 200] as const).includes(parsed.historyLimit as 25 | 50 | 100 | 200)
        ? (parsed.historyLimit as 25 | 50 | 100 | 200)
        : 50,
      historyRetention: (['never', '1d', '7d', '30d'] as const).includes(parsed.historyRetention as HistoryRetention)
        ? (parsed.historyRetention as HistoryRetention)
        : '7d',
      startHotkey: {
        ...DEFAULT_SETTINGS.startHotkey,
        ...(parsed.startHotkey ?? {}),
      },
      textProcessing: {
        ...DEFAULT_SETTINGS.textProcessing,
        ...(parsed.textProcessing ?? {}),
      },
      offlineModel: {
        ...DEFAULT_SETTINGS.offlineModel,
        ...(parsed.offlineModel ?? {}),
        englishDownloaded: Boolean(
          parsed.offlineModel?.englishDownloaded ??
            (parsed.offlineModel as unknown as { downloaded?: boolean } | undefined)?.downloaded ??
            false
        ),
        multilingualDownloaded: Boolean(parsed.offlineModel?.multilingualDownloaded ?? false),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadHistory(): DictationEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DictationEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [history, setHistory] = useState<DictationEntry[]>(loadHistory);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [status, setStatus] = useState<RecordingStatus>('idle');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [serverConfigured, setServerConfigured] = useState<boolean>(true);
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineModalPack, setOfflineModalPack] = useState<OfflinePackType>('english');
  const [pendingOnlineLang, setPendingOnlineLang] = useState<Language | null>(null);

  const [rawText, setRawText] = useState('');
  const [correctedText, setCorrectedText] = useState('');
  const [lastModelUsed, setLastModelUsed] = useState('');
  const [lastDurationMs, setLastDurationMs] = useState(0);

  // Paste target + Undo support
  const [pasteTargetText, setPasteTargetText] = useState('');
  const [previousPasteText, setPreviousPasteText] = useState<string | null>(null);
  const [previousClipboardText, setPreviousClipboardText] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Exact lone-Alt stop state machine refs
  const ignoreNextAltReleaseRef = useRef(false);
  const altDownAloneRef = useRef(false);
  const statusRef = useRef<RecordingStatus>('idle');
  const settingsRef = useRef<AppSettings>(settings);

  statusRef.current = status;
  settingsRef.current = settings;

  const recorder = useAudioRecorder(settings.selectedMicId, settings.speedMode === 'fast');

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
    },
    []
  );

  // Persist settings automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota issues
    }
  }, [settings]);

  // Persist history automatically, enforcing retention & max cap
  useEffect(() => {
    try {
      const pruned = pruneHistory(history, settings.historyLimit, settings.historyRetention);
      if (pruned.length !== history.length) {
        setHistory(pruned);
        return;
      }
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(pruned));
    } catch {
      // Ignore quota issues
    }
  }, [history, settings.historyLimit, settings.historyRetention]);

  // Apply reduce-motion class
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion);
  }, [settings.reduceMotion]);

  // Check server configuration status (no secret exposed)
  useEffect(() => {
    fetch('/api/status')
      .then((r) => r.json())
      .then((d: { serverConfigured?: boolean }) => {
        if (typeof d.serverConfigured === 'boolean') {
          setServerConfigured(d.serverConfigured);
        }
      })
      .catch(() => {
        setServerConfigured(false);
      });
  }, []);

  // Online / Offline network listeners with Auto-switch to Offline
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      if (settingsRef.current.autoSwitchOffline && settingsRef.current.mode === 'online') {
        const useEnglish = !settingsRef.current.offlineModel.multilingualDownloaded;
        setSettings((prev) => ({
          ...prev,
          mode: 'offline',
          language: useEnglish ? 'english' : prev.language,
        }));
        notify(
          useEnglish
            ? 'Internet stopped. Switched to Offline (English).'
            : 'Internet stopped. Auto-switched to Offline mode.',
          'warning'
        );
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [notify]);

  // Surface mic errors clearly
  useEffect(() => {
    if (recorder.micError) {
      setStatus('error');
      setStatusError(recorder.micError);
      notify(recorder.micError, 'error');
    }
  }, [recorder.micError, notify]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const addHistoryEntry = useCallback(
    (entry: Omit<DictationEntry, 'id' | 'createdAt'>) => {
      if (!settingsRef.current.saveHistory) return;
      const full: DictationEntry = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
      };
      setHistory((prev) =>
        pruneHistory(
          [full, ...prev],
          settingsRef.current.historyLimit,
          settingsRef.current.historyRetention
        )
      );
    },
    []
  );

  const handleCopyText = useCallback(
    async (text: string, label = 'Copied to clipboard') => {
      try {
        await navigator.clipboard.writeText(text);
        notify(label, 'success');
      } catch {
        notify('Could not access clipboard. Select and copy manually.', 'warning');
      }
    },
    [notify]
  );

  const handlePasteCorrected = useCallback(async () => {
    if (!correctedText) return;
    try {
      const existing = await navigator.clipboard.readText().catch(() => '');
      setPreviousClipboardText(existing);
    } catch {
      setPreviousClipboardText(null);
    }
    setPreviousPasteText(pasteTargetText);
    setPasteTargetText(correctedText);
    try {
      await navigator.clipboard.writeText(correctedText);
      notify('Copied & pasted corrected text.', 'success');
    } catch {
      notify('Pasted into preview box (clipboard permission blocked).', 'info');
    }
  }, [correctedText, pasteTargetText, notify]);

  const handleUndoLastPaste = useCallback(async () => {
    if (previousPasteText === null) return;
    setPasteTargetText(previousPasteText);
    setPreviousPasteText(null);
    if (previousClipboardText !== null) {
      try {
        await navigator.clipboard.writeText(previousClipboardText);
      } catch {
        // Ignore
      }
      setPreviousClipboardText(null);
    }
    notify('Last paste undone.', 'info');
  }, [previousPasteText, previousClipboardText, notify]);

  const handleStartListening = useCallback(async () => {
    if (statusRef.current === 'recording' || statusRef.current === 'processing') return;
    recorder.clearMicError();
    setStatusError(null);

    if (settingsRef.current.mode === 'offline') {
      const hasAnyPack =
        settingsRef.current.offlineModel.englishDownloaded ||
        settingsRef.current.offlineModel.multilingualDownloaded;
      if (!hasAnyPack) {
        setOfflineModalPack('english');
        setOfflineModalOpen(true);
        return;
      }
      if (
        settingsRef.current.language !== 'english' &&
        !settingsRef.current.offlineModel.multilingualDownloaded
      ) {
        setPendingOnlineLang(settingsRef.current.language);
        notify('Hindi & Hinglish need Online mode. Switch to Online or use English offline.', 'warning');
        return;
      }
      notify('Browser preview cannot run native Whisper audio weights. Use Online mode or test Offline cleanup below.', 'warning');
      return;
    }

    if (!isOnline) {
      if (settingsRef.current.autoSwitchOffline) {
        setSettings((prev) => ({ ...prev, mode: 'offline' }));
        notify('No internet. Switched to Offline mode.', 'warning');
      } else {
        setStatus('error');
        setStatusError('No internet connection. Switch to Offline mode or reconnect.');
      }
      return;
    }

    const started = await recorder.startRecording();
    if (started) {
      setStatus('recording');
    }
  }, [isOnline, notify, recorder]);

  const handleStopListening = useCallback(async () => {
    if (statusRef.current !== 'recording') return;
    const audio = await recorder.stopRecording();
    if (!audio) {
      setStatus('idle');
      notify('Recording was too short. Try speaking a bit longer.', 'info');
      return;
    }

    setLastDurationMs(audio.durationMs);
    setRawText('');
    setCorrectedText('');
    setStatus('processing');
    setStatusError(null);

    const s = settingsRef.current;

    try {
      const wantInstantRuleCleanup = s.textProcessing.enabled && s.instantCleanup;
      const wantServerCorrection = s.textProcessing.enabled && !s.instantCleanup;

      // Single streaming request eliminates extra round-trip latency and shows raw text instantly
      const dictateRes = await fetch('/api/dictate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: audio.base64,
          mimeType: audio.mimeType,
          language: s.language,
          transcribeModel: s.googleTranscribeModel,
          correctionModel: s.googleCorrectionModel,
          runCorrection: wantServerCorrection,
          options: s.textProcessing,
        }),
      });

      if (!dictateRes.ok) {
        const errData = (await dictateRes.json().catch(() => ({}))) as { message?: string };
        throw new Error(errData.message || 'Transcription failed. Please try again.');
      }

      const reader = dictateRes.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let raw = '';
      let cleaned = '';
      let unchanged = true;
      let usedModel = s.googleTranscribeModel;

      const processLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        const ev = JSON.parse(trimmed) as {
          type?: string;
          rawText?: string;
          correctedText?: string;
          unchanged?: boolean;
          model?: string;
          warning?: string;
          message?: string;
        };

        if (ev.type === 'error') {
          throw new Error(ev.message || 'Transcription failed. Please try again.');
        }

        if (ev.type === 'raw' && ev.rawText) {
          raw = ev.rawText.trim();
          usedModel = ev.model || usedModel;
          setRawText(raw);
          setLastModelUsed(usedModel);

          if (wantInstantRuleCleanup) {
            const fastClean = runOfflineRuleCleanup(raw, s.language, s.textProcessing);
            cleaned = fastClean.correctedText;
            unchanged = fastClean.unchanged;
            setCorrectedText(cleaned);
          } else if (!wantServerCorrection) {
            cleaned = raw;
            unchanged = true;
            setCorrectedText(cleaned);
          } else {
            setCorrectedText('');
          }
        }

        if (ev.type === 'corrected') {
          cleaned = (ev.correctedText || raw).trim();
          unchanged = Boolean(ev.unchanged ?? cleaned === raw);
          setCorrectedText(cleaned);
          if (ev.warning) {
            notify(ev.warning, 'warning');
          }
        }
      };

      if (reader) {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) processLine(line);
        }
        if (buffer.trim()) processLine(buffer);
      } else {
        const fullText = await dictateRes.text();
        for (const line of fullText.split('\n')) processLine(line);
      }

      if (!raw) {
        throw new Error('No clear speech was detected. Try speaking closer to the microphone.');
      }

      if (!cleaned) {
        cleaned = raw;
        unchanged = true;
        setCorrectedText(cleaned);
      }

      setStatus('success');

      addHistoryEntry({
        durationMs: audio.durationMs,
        language: s.language,
        mode: 'online',
        provider: s.provider,
        modelUsed: usedModel,
        rawText: raw,
        correctedText: cleaned,
        unchanged,
      });

      setPreviousPasteText(pasteTargetText);
      setPasteTargetText(cleaned);
      notify(
        unchanged ? 'Transcribed — no changes needed.' : 'Transcribed & cleaned. Ready to paste.',
        'success'
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      setStatus('error');
      setStatusError(message);
      notify(message, 'error');
    }
  }, [addHistoryEntry, notify, pasteTargetText, recorder]);

  const handleOfflineRuleTest = useCallback(
    (sampleRaw: string) => {
      const s = settingsRef.current;
      const result = runOfflineRuleCleanup(sampleRaw, s.language, s.textProcessing);
      setRawText(sampleRaw);
      setCorrectedText(result.correctedText);
      setLastModelUsed('Rule-based');
      setLastDurationMs(0);
      setStatus('success');
      setStatusError(null);
      addHistoryEntry({
        durationMs: 0,
        language: s.language,
        mode: 'offline',
        provider: 'local',
        modelUsed: 'Rule-based',
        rawText: sampleRaw,
        correctedText: result.correctedText,
        unchanged: result.unchanged,
      });
      notify(result.unchanged ? 'Checked — no changes needed.' : 'Cleaned with local offline rules.', 'success');
    },
    [addHistoryEntry, notify]
  );

  // Exact browser hotkey state machine:
  // - Default Alt+A starts listening.
  // - Releasing the Alt from starting Alt+A must NOT stop immediately.
  // - A lone Alt tap stops & transcribes.
  // - Pressing start hotkey again stops as a backup.
  useEffect(() => {
    const isTypingField = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingField(e.target) && !e.altKey && !e.ctrlKey) return;

      const hk = settingsRef.current.startHotkey;

      if (e.key === 'Alt' && !e.repeat) {
        altDownAloneRef.current = !e.ctrlKey && !e.shiftKey && !e.metaKey;
      } else if (e.key !== 'Alt') {
        altDownAloneRef.current = false;
      }

      if (matchesHotkey(e, hk) && !e.repeat) {
        e.preventDefault();
        if (hk.alt) {
          ignoreNextAltReleaseRef.current = true;
          altDownAloneRef.current = false;
        }
        if (statusRef.current === 'recording') {
          handleStopListening();
        } else if (statusRef.current !== 'processing') {
          handleStartListening();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        if (ignoreNextAltReleaseRef.current) {
          // Do NOT stop immediately when releasing Alt from starting Alt+A
          ignoreNextAltReleaseRef.current = false;
          altDownAloneRef.current = false;
          return;
        }
        if (altDownAloneRef.current && statusRef.current === 'recording') {
          e.preventDefault();
          altDownAloneRef.current = false;
          handleStopListening();
        }
        altDownAloneRef.current = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleStartListening, handleStopListening]);

  return (
    <div className="min-h-screen w-full p-4 md:p-6 flex items-center justify-center">
      {/* Desktop-style Alex window frame matching Midnight Periwinkle template */}
      <div className="w-full max-w-[1160px] min-h-[720px] md:h-[calc(100vh-48px)] md:max-h-[820px] bg-[#11111B] rounded-[18px] border border-[#2A3350] overflow-hidden flex flex-col shadow-[0_44px_96px_rgba(0,0,0,0.58),0_6px_22px_rgba(0,0,0,0.42)]">
        {/* Title bar */}
        <div className="h-[42px] shrink-0 bg-[#141726] border-b border-[#A5B4FC]/[0.07] px-4 flex items-center gap-2.5 select-none">
          <img
            src="/assets/alex-icon.png"
            alt="Alex icon"
            className="w-5 h-5 object-contain logo-blend"
          />
          <span className="text-[13px] font-semibold text-[#A5B0C5]">Alex</span>
          <span className="text-[12px] text-[#718096]">Voice Workspace</span>
          <div className="ml-auto flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#718096]">
            {settings.mode === 'offline' ? (
              <span className="text-[#86EFAC]">Offline</span>
            ) : (
              <span>{isOnline ? 'Online' : 'No internet'}</span>
            )}
          </div>
        </div>

        {/* Main workspace layout */}
        <div className="flex flex-1 min-h-0 max-md:flex-col">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            historyCount={history.length}
            recordingStatus={status}
            floatingPreviewOpen={settings.showFloatingPill}
            onToggleFloatingPreview={() =>
              updateSettings({ showFloatingPill: !settings.showFloatingPill })
            }
          />

          <main
            className="flex-1 min-w-0 p-6 md:px-7 md:py-6 flex flex-col overflow-hidden"
            style={{ background: 'linear-gradient(180deg, #131423 0%, #11111B 130px)' }}
          >
            {activeTab === 'home' && (
              <HomeView
                settings={settings}
                onUpdateSettings={updateSettings}
                status={status}
                statusError={statusError}
                isOnline={isOnline}
                serverConfigured={serverConfigured}
                devices={recorder.devices}
                activeMicLabel={recorder.activeMicLabel}
                durationMs={recorder.durationMs}
                micLevel={recorder.micLevel}
                waveBars={recorder.waveBars}
                rawText={rawText}
                correctedText={correctedText}
                lastModelUsed={lastModelUsed}
                lastDurationMs={lastDurationMs}
                lastPasteTargetText={pasteTargetText}
                canUndoPaste={previousPasteText !== null}
                onStartListening={handleStartListening}
                onStopListening={handleStopListening}
                onCopyRaw={() => handleCopyText(rawText, 'Raw transcript copied.')}
                onPasteCorrected={handlePasteCorrected}
                onUndoLastPaste={handleUndoLastPaste}
                onOpenSettings={() => setActiveTab('settings')}
                onRequestOfflineModel={(pack = 'english') => {
                  setOfflineModalPack(pack);
                  setOfflineModalOpen(true);
                }}
                onPromptHindiChoice={(lang) => {
                  setPendingOnlineLang(lang);
                  setOfflineModalPack('multilingual');
                  setOfflineModalOpen(true);
                }}
                onSwitchOnlineWithLanguage={(lang) => {
                  setPendingOnlineLang(null);
                  updateSettings({ mode: 'online', language: lang });
                  notify(`Switched to Online mode for ${lang === 'hindi' ? 'Hindi' : lang === 'hinglish' ? 'Hinglish' : 'Auto'}.`, 'success');
                }}
                onOfflineLanguagePrompt={setPendingOnlineLang}
                pendingOnlineLang={pendingOnlineLang}
                onRetry={handleStartListening}
                onLoadQuickOfflineDemo={handleOfflineRuleTest}
              />
            )}

            {activeTab === 'history' && (
              <HistoryView
                history={history}
                saveHistory={settings.saveHistory}
                historyLimit={settings.historyLimit}
                onToggleSaveHistory={(next) => {
                  updateSettings({ saveHistory: next });
                  notify(
                    next ? 'History saving turned ON.' : 'History saving turned OFF — zero new entries saved.',
                    next ? 'success' : 'info'
                  );
                }}
                onCopy={(text) => handleCopyText(text, 'Copied transcript.')}
                onDelete={(id) => {
                  setHistory((prev) => prev.filter((item) => item.id !== id));
                  notify('Entry deleted.', 'info');
                }}
                onDeleteAll={() => {
                  setHistory([]);
                  notify('All history deleted.', 'info');
                }}
                onGoHome={() => setActiveTab('home')}
                onOpenSettings={() => setActiveTab('settings')}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                onUpdateSettings={updateSettings}
                devices={recorder.devices}
                micLevel={recorder.micLevel}
                isTestingMic={recorder.isTestingMic}
                onToggleMicTest={recorder.toggleMicTest}
                serverConfigured={serverConfigured}
                onRequestOfflineModel={(pack = 'english') => {
                  setOfflineModalPack(pack);
                  setOfflineModalOpen(true);
                }}
                onNotify={notify}
              />
            )}
          </main>
        </div>
      </div>

      {/* Floating Pill Overlay */}
      <FloatingPill
        visible={settings.showFloatingPill && (status === 'recording' || status === 'processing' || activeTab !== 'home')}
        status={status}
        durationMs={recorder.durationMs}
        waveBars={recorder.waveBars}
        onStop={handleStopListening}
        onStart={handleStartListening}
        onDismiss={() => updateSettings({ showFloatingPill: false })}
      />

      {/* First-time Offline Whisper Confirmation Modal */}
      <OfflineDownloadModal
        open={offlineModalOpen}
        pack={offlineModalPack}
        requestedLanguage={pendingOnlineLang}
        modelName={
          offlineModalPack === 'english'
            ? settings.offlineModel.englishModelName
            : settings.offlineModel.multilingualModelName
        }
        sizeLabel={
          offlineModalPack === 'english'
            ? settings.offlineModel.englishSizeLabel
            : settings.offlineModel.multilingualSizeLabel
        }
        onCancel={() => setOfflineModalOpen(false)}
        onSwitchOnline={() => {
          const targetLang = pendingOnlineLang || 'hindi';
          setOfflineModalOpen(false);
          setPendingOnlineLang(null);
          updateSettings({ mode: 'online', language: targetLang });
          notify('Switched to Online mode — no 809 MB download needed.', 'success');
        }}
        onConfirmComplete={() => {
          setOfflineModalOpen(false);
          if (offlineModalPack === 'english') {
            const switchToEnglish = !settings.offlineModel.multilingualDownloaded && settings.language !== 'english';
            setPendingOnlineLang(null);
            updateSettings({
              mode: 'offline',
              language: switchToEnglish ? 'english' : settings.language,
              offlineModel: {
                ...settings.offlineModel,
                englishDownloaded: true,
              },
            });
            notify(
              switchToEnglish
                ? 'English Offline ready (142 MB). Use Online for Hindi & Hinglish.'
                : 'English Offline ready (142 MB).',
              'success'
            );
          } else {
            const targetLang = pendingOnlineLang || settings.language;
            setPendingOnlineLang(null);
            updateSettings({
              mode: 'offline',
              language: targetLang,
              offlineModel: {
                ...settings.offlineModel,
                multilingualDownloaded: true,
              },
            });
            notify('Hindi & Multilingual offline pack ready (809 MB).', 'success');
          }
        }}
      />

      {/* Toast */}
      <Toast toast={toast} />
    </div>
  );
}
