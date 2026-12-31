import { Check, Square } from 'lucide-react';
import type { RecordingStatus } from '../types';

interface FloatingPillProps {
  visible: boolean;
  status: RecordingStatus;
  durationMs: number;
  waveBars: number[];
  onStop: () => void;
  onStart: () => void;
  onDismiss: () => void;
}

function formatShortTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function FloatingPill({
  visible,
  status,
  durationMs,
  waveBars,
  onStop,
  onStart,
  onDismiss,
}: FloatingPillProps) {
  if (!visible) return null;

  const pillWave = waveBars.slice(0, 10);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 bottom-7 z-40 flex items-center gap-3.5 bg-[#171B2B]/94 border border-[#A5B4FC]/32 rounded-full pl-3.5 pr-4 py-2.5 shadow-[0_22px_54px_rgba(0,0,0,0.55),0_0_0_5px_rgba(129,140,248,0.10)] backdrop-blur-md anim-pill-float"
    >
      <img
        src="/assets/alex-icon.png"
        alt="Alex"
        className="w-7 h-7 object-contain logo-blend shrink-0"
      />

      {status === 'recording' ? (
        <>
          <div className="flex items-center gap-[2.5px] h-6 w-14">
            {pillWave.map((b, i) => (
              <span
                key={i}
                className="flex-1 rounded-full bg-gradient-to-t from-[#60A5FA] to-[#A5B4FC] transition-[height] duration-[90ms]"
                style={{ height: `${Math.max(22, Math.round(b * 100))}%` }}
              />
            ))}
          </div>
          <span className="font-mono-tabular text-[15px] font-semibold text-[#F8FAFC] min-w-[44px]">
            {formatShortTime(durationMs)}
          </span>
          <span className="w-px h-5 bg-[#A5B4FC]/22" />
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-1.5 text-[12px] text-[#A5B0C5] hover:text-white cursor-pointer whitespace-nowrap"
          >
            <Square className="w-3 h-3 fill-[#F9A8D4] text-[#F9A8D4]" />
            <kbd className="hot">Alt</kbd>
            <span>stop</span>
          </button>
        </>
      ) : status === 'processing' ? (
        <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#FDE68A] pr-1 whitespace-nowrap">
          <span className="w-3.5 h-3.5 rounded-full border-2 border-[#FDE68A]/25 border-t-[#FDE68A] animate-spin" />
          Cleaning...
        </div>
      ) : status === 'success' ? (
        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#86EFAC] pr-1 whitespace-nowrap">
          <Check className="w-4 h-4" />
          Ready to paste
        </div>
      ) : (
        <div className="flex items-center gap-2.5 whitespace-nowrap">
          <button
            type="button"
            onClick={onStart}
            className="text-[12.5px] font-semibold text-[#A5B4FC] hover:text-white cursor-pointer"
          >
            Start listening
          </button>
          <span className="w-px h-4 bg-[#A5B4FC]/20" />
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hide floating pill"
            className="text-[11px] text-[#718096] hover:text-[#A5B0C5] cursor-pointer px-1"
          >
            Hide
          </button>
        </div>
      )}
    </div>
  );
}
