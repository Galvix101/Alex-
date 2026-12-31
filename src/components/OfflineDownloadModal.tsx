import { useEffect, useState } from 'react';
import { Download, Globe, HardDrive, ShieldCheck, X } from 'lucide-react';
import type { Language } from '../types';
import { LANGUAGE_LABELS } from '../types';

export type OfflinePackType = 'english' | 'multilingual';

interface OfflineDownloadModalProps {
  open: boolean;
  pack: OfflinePackType;
  requestedLanguage?: Language | null;
  modelName: string;
  sizeLabel: string;
  onConfirmComplete: () => void;
  onSwitchOnline?: () => void;
  onCancel: () => void;
}

export function OfflineDownloadModal({
  open,
  pack,
  requestedLanguage,
  modelName,
  sizeLabel,
  onConfirmComplete,
  onSwitchOnline,
  onCancel,
}: OfflineDownloadModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!open) {
      setDownloading(false);
      setProgress(0);
    }
  }, [open]);

  useEffect(() => {
    if (!downloading) return;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        const step = pack === 'english' ? 14 + Math.random() * 14 : 7 + Math.random() * 10;
        const next = Math.min(100, prev + step);
        if (next >= 100) {
          window.clearInterval(id);
          window.setTimeout(() => onConfirmComplete(), 320);
          return 100;
        }
        return next;
      });
    }, 170);
    return () => window.clearInterval(id);
  }, [downloading, onConfirmComplete, pack]);

  if (!open) return null;

  const isEnglish = pack === 'english';
  const langTitle =
    requestedLanguage && requestedLanguage !== 'english'
      ? LANGUAGE_LABELS[requestedLanguage]
      : 'Hindi';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-dl-title"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm grid place-items-center p-4"
    >
      <div className="w-full max-w-[490px] bg-[#202943] border border-[#A5B4FC]/22 rounded-2xl p-6 shadow-[0_32px_80px_rgba(0,0,0,0.6)] anim-screen">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#818CF8]/18 border border-[#A5B4FC]/25 grid place-items-center text-[#A5B4FC]">
              {isEnglish ? <HardDrive className="w-5 h-5" /> : <Globe className="w-5 h-5" />}
            </div>
            <div>
              <h2 id="offline-dl-title" className="text-[17px] font-bold text-[#F8FAFC]">
                {isEnglish ? 'Enable English Offline' : `Use ${langTitle}: Online or Offline`}
              </h2>
              <p className="text-[12px] text-[#A5B0C5] font-mono-tabular">
                {modelName} · {sizeLabel}
              </p>
            </div>
          </div>
          {!downloading && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close"
              className="w-8 h-8 rounded-lg grid place-items-center text-[#718096] hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {isEnglish ? (
          <p className="text-[13.5px] text-[#A5B0C5] leading-relaxed mb-4">
            English works in <b className="text-[#F8FAFC]">both Online and Offline</b> using this lightweight <b className="text-[#86EFAC]">{sizeLabel}</b> pack (no 809 MB file needed). For <b className="text-[#F8FAFC]">Hindi</b>, you can choose Online anytime or download the Hindi pack later.
          </p>
        ) : (
          <>
            <p className="text-[13.5px] text-[#A5B0C5] leading-relaxed mb-4">
              Choose how you want to use <b className="text-[#F8FAFC]">{langTitle}</b>. English already works both Online and Offline.
            </p>

            {!downloading && (
              <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-3 mb-4">
                {onSwitchOnline && (
                  <button
                    type="button"
                    onClick={onSwitchOnline}
                    className="text-left rounded-[14px] p-4 bg-[#1B2138] border-[1.5px] border-[#60A5FA]/35 hover:border-[#60A5FA] hover:bg-[#60A5FA]/[0.09] transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 text-[#60A5FA] font-semibold text-[13.5px] mb-1.5">
                      <Globe className="w-4 h-4" />
                      Use Online Mode
                    </div>
                    <p className="text-[12px] text-[#A5B0C5] leading-relaxed">
                      Instant. No download needed. Uses internet.
                    </p>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setDownloading(true)}
                  className="text-left rounded-[14px] p-4 bg-[#1B2138] border-[1.5px] border-[#818CF8]/45 hover:border-[#A5B4FC] hover:bg-[#818CF8]/[0.14] transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-2 text-[#A5B4FC] font-semibold text-[13.5px] mb-1.5">
                    <Download className="w-4 h-4" />
                    Download ({sizeLabel})
                  </div>
                  <p className="text-[12px] text-[#A5B0C5] leading-relaxed">
                    Download once. Use {langTitle} both Online & Offline.
                  </p>
                </button>
              </div>
            )}
          </>
        )}

        <div className="flex items-start gap-2.5 bg-[#12152A] border border-[#A5B4FC]/12 rounded-xl px-3.5 py-2.5 text-[12px] text-[#718096] mb-5">
          <ShieldCheck className="w-4 h-4 text-[#86EFAC] shrink-0 mt-0.5" />
          <span>
            In this web preview, confirming unlocks Offline rule-based cleanup without downloading {sizeLabel} into your browser. On Windows, <b className="text-[#A5B0C5]">Alex.exe</b> downloads the local model file once.
          </span>
        </div>

        {downloading ? (
          <div className="space-y-2">
            <div className="flex justify-between text-[12px] font-mono-tabular">
              <span className="text-[#FDE68A]">
                {isEnglish ? 'Enabling English offline...' : `Downloading ${langTitle} offline pack...`}
              </span>
              <span className="text-[#F8FAFC] font-semibold">{Math.round(progress)}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-[#12152A] overflow-hidden border border-[#A5B4FC]/10">
              <div
                className="h-full bg-gradient-to-r from-[#60A5FA] via-[#818CF8] to-[#A5B4FC] transition-[width] duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-[10px] text-[13px] font-semibold text-[#A5B0C5] bg-[#12152A] border border-[#A5B4FC]/15 hover:text-white cursor-pointer"
            >
              Stay on English
            </button>
            {isEnglish && (
              <button
                type="button"
                onClick={() => setDownloading(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#818CF8] to-[#6366F1] shadow-[0_8px_20px_rgba(99,102,241,0.38)] hover:shadow-[0_10px_24px_rgba(99,102,241,0.5)] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Enable ({sizeLabel})
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
