import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Mic,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import type { DictationEntry, Language } from '../types';
import { LANGUAGE_LABELS } from '../types';
import { computeTranscriptDiff } from '../utils/diffWords';

interface HistoryViewProps {
  history: DictationEntry[];
  saveHistory: boolean;
  historyLimit: number;
  onToggleSaveHistory: (next: boolean) => void;
  onCopy: (text: string) => void;
  onDelete: (id: string) => void;
  onDeleteAll: () => void;
  onGoHome: () => void;
  onOpenSettings: () => void;
}

type DateFilter = 'all' | 'today' | 'week';

function getDayGroup(timestamp: number): 'Today' | 'Yesterday' | 'Earlier' {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86_400_000;
  if (timestamp >= startToday) return 'Today';
  if (timestamp >= startYesterday) return 'Yesterday';
  return 'Earlier';
}

function formatClock(timestamp: number): string {
  const d = new Date(timestamp);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function langBadgeClass(lang: Language): string {
  switch (lang) {
    case 'hinglish':
      return 'bg-[#F9A8D4]/14 text-[#F9A8D4]';
    case 'english':
      return 'bg-[#60A5FA]/14 text-[#60A5FA]';
    case 'hindi':
      return 'bg-[#FDE68A]/14 text-[#FDE68A]';
    default:
      return 'bg-[#A5B4FC]/14 text-[#A5B4FC]';
  }
}

export function HistoryView({
  history,
  saveHistory,
  historyLimit,
  onToggleSaveHistory,
  onCopy,
  onDelete,
  onDeleteAll,
  onGoHome,
  onOpenSettings,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [langFilter, setLangFilter] = useState<'all' | Language>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startWeek = startToday - 6 * 86_400_000;

    return history.filter((item) => {
      if (langFilter !== 'all' && item.language !== langFilter) return false;
      if (dateFilter === 'today' && item.createdAt < startToday) return false;
      if (dateFilter === 'week' && item.createdAt < startWeek) return false;
      if (q) {
        const hitCorrected = item.correctedText.toLowerCase().includes(q);
        const hitRaw = item.rawText.toLowerCase().includes(q);
        if (!hitCorrected && !hitRaw) return false;
      }
      return true;
    });
  }, [history, query, langFilter, dateFilter]);

  const storageKb = useMemo(() => {
    try {
      const bytes = new Blob([JSON.stringify(history)]).size;
      return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
    } catch {
      return '0 KB';
    }
  }, [history]);

  const grouped = useMemo(() => {
    const groups: Record<'Today' | 'Yesterday' | 'Earlier', DictationEntry[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    for (const item of filtered) {
      groups[getDayGroup(item.createdAt)].push(item);
    }
    return (['Today', 'Yesterday', 'Earlier'] as const)
      .map((label) => ({ label, items: groups[label] }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  const handleCopyItem = (item: DictationEntry) => {
    onCopy(item.correctedText);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
  };

  return (
    <div className="flex flex-col gap-4 h-full min-h-0 anim-screen">
      {/* Header */}
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[25px] font-bold tracking-[-0.015em] text-[#F8FAFC] leading-tight">
            History
          </h1>
          <p className="text-[13.5px] text-[#A5B0C5] mt-1">
            Review past dictations. Raw and corrected text stay together.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center gap-2.5 bg-[#202943] border border-[#A5B4FC]/14 rounded-[12px] px-3.5 py-2">
            <span className="text-[12.5px] font-semibold text-[#F8FAFC] whitespace-nowrap">
              Save history
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={saveHistory}
              aria-label="Save dictation history"
              onClick={() => onToggleSaveHistory(!saveHistory)}
              className={`w-[44px] h-[24px] rounded-full relative shrink-0 transition-colors duration-200 cursor-pointer ${
                saveHistory ? 'bg-gradient-to-br from-[#818CF8] to-[#6366F1]' : 'bg-[#2C3757]'
              }`}
            >
              <span
                className={`absolute top-[3px] left-[3px] w-[18px] h-[18px] rounded-full transition-transform duration-200 ${
                  saveHistory ? 'translate-x-[20px] bg-white' : 'translate-x-0 bg-[#C7D2FE]'
                }`}
              />
            </button>
          </div>

          {history.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmDeleteAll ? (
                <>
                  <span className="text-[12.5px] text-[#FCA5A5] font-medium">Delete all {history.length}?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteAll();
                      setConfirmDeleteAll(false);
                      setExpandedId(null);
                    }}
                    className="px-3 py-2 rounded-[10px] text-[12.5px] font-semibold bg-[#FCA5A5]/18 border border-[#FCA5A5]/45 text-[#FCA5A5] hover:bg-[#FCA5A5]/28 cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAll(false)}
                    className="px-3 py-2 rounded-[10px] text-[12.5px] font-semibold text-[#A5B0C5] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAll(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-[12.5px] font-semibold bg-[#FCA5A5]/[0.07] border border-[#FCA5A5]/25 text-[#FCA5A5] hover:bg-[#FCA5A5]/14 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete all
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Search + Date filter */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-[220px] flex items-center gap-2.5 bg-[#202943] border border-[#A5B4FC]/10 focus-within:border-[#818CF8] rounded-[13px] px-4 transition-colors">
          <Search className="w-4 h-4 text-[#718096] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search transcripts..."
            aria-label="Search transcripts"
            className="flex-1 bg-transparent border-none outline-none text-[13.5px] text-[#F8FAFC] placeholder-[#718096] py-3 min-w-0"
          />
        </div>

        <select
          aria-label="Date filter"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as DateFilter)}
          className="bg-[#202943] border border-[#A5B4FC]/14 rounded-[12px] px-3.5 py-3 text-[13px] text-[#A5B0C5] outline-none focus:border-[#818CF8] cursor-pointer"
        >
          <option value="all">All dates</option>
          <option value="today">Today</option>
          <option value="week">Last 7 days</option>
        </select>
      </div>

      {/* Language filter chips + local note */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['all', 'english', 'hinglish', 'hindi'] as const).map((chip) => {
          const active = langFilter === chip;
          const label = chip === 'all' ? 'All' : LANGUAGE_LABELS[chip];
          return (
            <button
              key={chip}
              type="button"
              onClick={() => setLangFilter(chip)}
              className={`text-[12.5px] font-semibold border rounded-full px-3.5 py-1.5 min-h-[34px] transition-all cursor-pointer ${
                active
                  ? 'bg-[#818CF8]/20 border-[#818CF8] text-white'
                  : 'border-[#A5B4FC]/18 text-[#A5B0C5] hover:text-white hover:border-[#A5B4FC]/40'
              }`}
            >
              {label}
            </button>
          );
        })}

        <span className="ml-auto inline-flex items-center gap-1.5 text-[12px] text-[#718096]">
          <Shield className="w-3.5 h-3.5 text-[#86EFAC]" />
          {saveHistory
            ? `Text only · ${history.length}/${historyLimit} (${storageKb}) · Audio never saved`
            : 'History saving is OFF · Zero storage used'}
        </span>
      </div>

      {/* List */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-2.5">
        {!saveHistory && history.length === 0 ? (
          <div className="flex-1 grid place-items-center bg-[#1B2138]/70 border border-[#A5B4FC]/10 rounded-2xl p-10 text-center">
            <div className="max-w-[380px]">
              <div className="w-12 h-12 rounded-2xl bg-[#86EFAC]/12 border border-[#86EFAC]/25 grid place-items-center text-[#86EFAC] mx-auto mb-4">
                <Shield className="w-6 h-6" />
              </div>
              <h2 className="text-[16px] font-bold text-[#F8FAFC] mb-1.5">History saving is turned off</h2>
              <p className="text-[13.5px] text-[#718096] leading-relaxed mb-5">
                New dictations are not saved anywhere on your device so zero extra storage is used. You can turn it back on anytime in Settings.
              </p>
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onToggleSaveHistory(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[11px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#818CF8] to-[#6366F1] shadow-[0_8px_20px_rgba(99,102,241,0.38)] cursor-pointer"
                >
                  Turn history back on
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[11px] text-[13px] font-semibold text-[#A5B4FC] bg-[#818CF8]/14 border border-[#A5B4FC]/25 hover:bg-[#818CF8]/22 cursor-pointer"
                >
                  Settings
                </button>
              </div>
            </div>
          </div>
        ) : history.length === 0 ? (
          <div className="flex-1 grid place-items-center bg-[#1B2138]/70 border border-[#A5B4FC]/10 rounded-2xl p-10 text-center">
            <div className="max-w-[360px]">
              <div className="w-12 h-12 rounded-2xl bg-[#818CF8]/14 border border-[#A5B4FC]/20 grid place-items-center text-[#A5B4FC] mx-auto mb-4">
                <Mic className="w-6 h-6" />
              </div>
              <h2 className="text-[16px] font-bold text-[#F8FAFC] mb-1.5">No dictations yet</h2>
              <p className="text-[13.5px] text-[#718096] leading-relaxed mb-5">
                Start speaking from Home and every transcript will appear here with both raw and corrected text.
              </p>
              <button
                type="button"
                onClick={onGoHome}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[11px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#818CF8] to-[#6366F1] shadow-[0_8px_20px_rgba(99,102,241,0.38)] cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                Start dictating
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center text-[#718096] text-[14px] py-12">
            No transcripts match your current search or filters.
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label} className="flex flex-col gap-2">
              <div className="text-[11px] font-semibold tracking-[0.13em] uppercase text-[#718096] mt-2 first:mt-0 px-1">
                {group.label}
              </div>
              {group.items.map((item) => {
                const isExpanded = expandedId === item.id;
                const diff = isExpanded ? computeTranscriptDiff(item.rawText, item.correctedText) : null;
                return (
                  <article
                    key={item.id}
                    className="bg-[#202943] border border-[#A5B4FC]/10 hover:border-[#A5B4FC]/28 rounded-[14px] transition-[border-color,transform] duration-[160ms]"
                  >
                    <div className="flex items-start gap-4 px-4 py-3.5">
                      <span className="font-mono-tabular text-[12px] text-[#718096] w-[46px] shrink-0 pt-0.5">
                        {formatClock(item.createdAt)}
                      </span>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-[14.5px] font-medium text-[#F8FAFC] leading-snug truncate">
                          {item.correctedText}
                        </p>
                        <p className="text-[12.5px] text-[#718096] mt-1 truncate">
                          Raw: {item.rawText}
                        </p>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`text-[11px] font-semibold rounded-full px-2.5 py-1 ${langBadgeClass(item.language)}`}>
                          {LANGUAGE_LABELS[item.language]}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleCopyItem(item)}
                          title="Copy corrected text"
                          className={`w-9 h-9 grid place-items-center rounded-[9px] transition-colors cursor-pointer ${
                            copiedId === item.id
                              ? 'text-[#86EFAC] bg-[#86EFAC]/12'
                              : 'text-[#718096] hover:bg-[#818CF8]/14 hover:text-[#A5B4FC]'
                          }`}
                        >
                          {copiedId === item.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        </button>

                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded-md text-[11px] font-semibold bg-[#FCA5A5]/20 text-[#FCA5A5] cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-md text-[11px] text-[#718096] hover:text-white cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            title="Delete entry"
                            className="w-9 h-9 grid place-items-center rounded-[9px] text-[#718096] hover:bg-[#FCA5A5]/14 hover:text-[#FCA5A5] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : item.id)}
                          aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                          className="w-8 h-8 grid place-items-center rounded-[9px] text-[#718096] hover:text-[#F8FAFC] cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {isExpanded && diff && (
                      <div className="border-t border-[#A5B4FC]/10 bg-[#1B2138]/75 rounded-b-[14px] p-4 grid grid-cols-2 max-md:grid-cols-1 gap-4">
                        <div>
                          <div className="text-[10.5px] font-semibold tracking-[0.12em] uppercase text-[#718096] mb-1.5">
                            Raw transcript
                          </div>
                          <p className="text-[13.5px] leading-relaxed text-[#A5B0C5]">
                            {diff.rawTokens.map((tok, i) => (
                              <span key={i}>
                                {tok.kind === 'removed' ? (
                                  <span className="bg-[#F9A8D4]/14 text-[#F9A8D4] rounded px-1 line-through">
                                    {tok.text}
                                  </span>
                                ) : (
                                  tok.text
                                )}
                                {i < diff.rawTokens.length - 1 ? ' ' : ''}
                              </span>
                            ))}
                          </p>
                        </div>

                        <div>
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-[10.5px] font-semibold tracking-[0.12em] uppercase text-[#F9A8D4]">
                              Corrected text
                            </span>
                            {diff.unchanged && (
                              <span className="text-[10.5px] font-semibold text-[#86EFAC]">No changes needed</span>
                            )}
                          </div>
                          <p className="text-[13.5px] leading-relaxed text-[#F8FAFC]">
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
                        </div>

                        <div className="col-span-full flex items-center gap-4 text-[11.5px] text-[#718096] pt-2 border-t border-[#A5B4FC]/[0.07]">
                          <span className="font-mono-tabular">
                            Duration: {(item.durationMs / 1000).toFixed(1)}s
                          </span>
                          <span className="capitalize">Mode: {item.mode}</span>
                          <span className="font-mono-tabular">Engine: {item.modelUsed}</span>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
