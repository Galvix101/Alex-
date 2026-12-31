import { Clock, Home, Settings } from 'lucide-react';
import type { NavTab, RecordingStatus } from '../types';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  historyCount: number;
  recordingStatus: RecordingStatus;
  onToggleFloatingPreview: () => void;
  floatingPreviewOpen: boolean;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  historyCount,
  recordingStatus,
  onToggleFloatingPreview,
  floatingPreviewOpen,
}: SidebarProps) {
  const statusInfo = (() => {
    switch (recordingStatus) {
      case 'recording':
        return { label: 'Listening now', dotClass: 'bg-[#F9A8D4] shadow-[0_0_0_3px_rgba(249,168,212,0.18)] anim-blink' };
      case 'processing':
        return { label: 'Processing', dotClass: 'bg-[#FDE68A] shadow-[0_0_0_3px_rgba(253,230,138,0.18)] anim-blink' };
      case 'error':
        return { label: 'Needs attention', dotClass: 'bg-[#FCA5A5] shadow-[0_0_0_3px_rgba(252,165,165,0.18)]' };
      case 'success':
      case 'idle':
      default:
        return { label: 'Ready to listen', dotClass: 'bg-[#86EFAC] shadow-[0_0_0_3px_rgba(134,239,172,0.16)]' };
    }
  })();

  const items: Array<{ id: NavTab; label: string; icon: typeof Home; badge?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'history', label: 'History', icon: Clock, badge: historyCount },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-[220px] shrink-0 bg-[#171B2B] border-r border-[#A5B4FC]/[0.08] px-4 py-6 flex flex-col max-md:w-full max-md:flex-row max-md:items-center max-md:py-3 max-md:border-r-0 max-md:border-b">
      {/* Full Alex logo on home sidebar */}
      <div className="mb-7 max-md:mb-0 max-md:mr-4 shrink-0">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#818CF8] rounded-lg"
          aria-label="Alex Home"
        >
          <img
            src="/assets/alex-logo.png"
            alt="Alex"
            className="h-9 w-auto logo-blend ml-1.5 max-md:h-7 max-md:ml-0"
          />
        </button>
        <p className="text-[9.5px] font-semibold tracking-[0.16em] text-[#718096] mt-2 ml-2 uppercase max-md:hidden">
          Local-first AI voice typing
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex flex-col gap-1.5 max-md:flex-row max-md:gap-1 max-md:ml-auto" aria-label="Primary navigation">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-[11px] text-[13.5px] font-medium min-h-[44px] w-full text-left transition-[background,color,transform] duration-[160ms] ease-out cursor-pointer max-md:w-auto max-md:min-h-[38px] max-md:px-3 ${
                active
                  ? 'bg-[#818CF8]/15 text-[#F8FAFC]'
                  : 'text-[#A5B0C5] hover:bg-white/[0.045] hover:text-[#F8FAFC] hover:translate-x-[2px] max-md:hover:translate-x-0'
              }`}
            >
              {active && (
                <span
                  className="absolute -left-4 top-2 bottom-2 w-[3.5px] rounded-sm bg-gradient-to-b from-[#A5B4FC] to-[#818CF8] transition-all duration-[180ms] ease-out max-md:hidden"
                  aria-hidden="true"
                />
              )}
              <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-[#A5B4FC]' : 'text-[#A5B0C5]'}`} />
              <span className="max-sm:hidden">{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="ml-auto text-[11px] font-semibold font-mono-tabular text-[#A5B4FC] bg-[#818CF8]/16 rounded-full px-2 py-0.5 max-md:ml-1">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom status & mini-pill toggle */}
      <div className="mt-auto pt-4 border-t border-[#A5B4FC]/[0.08] flex flex-col gap-3 max-md:hidden">
        <button
          type="button"
          onClick={onToggleFloatingPreview}
          className={`flex items-center justify-between px-2.5 py-2 rounded-[10px] text-[12px] font-medium border transition-[background,border-color,color] duration-[150ms] cursor-pointer ${
            floatingPreviewOpen
              ? 'bg-[#818CF8]/14 border-[#818CF8]/35 text-[#F8FAFC]'
              : 'bg-[#12152A]/70 border-[#A5B4FC]/10 text-[#A5B0C5] hover:border-[#A5B4FC]/25 hover:text-[#F8FAFC]'
          }`}
        >
          <span>Floating pill</span>
          <span className={`text-[11px] font-mono-tabular font-semibold ${floatingPreviewOpen ? 'text-[#86EFAC]' : 'text-[#718096]'}`}>
            {floatingPreviewOpen ? 'ON' : 'OFF'}
          </span>
        </button>

        <div className="flex items-center gap-2 text-[12.5px] text-[#A5B0C5] px-2">
          <span className={`w-2 h-2 rounded-full shrink-0 ${statusInfo.dotClass}`} />
          <span>{statusInfo.label}</span>
        </div>
        <div className="text-[11.5px] text-[#718096] px-2 leading-relaxed">
          Your voice. <b className="text-[#A5B4FC] font-semibold">Your words.</b> · v1.0
        </div>
      </div>
    </aside>
  );
}
