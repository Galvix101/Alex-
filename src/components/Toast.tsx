import type { ToastMessage } from '../types';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

interface ToastProps {
  toast: ToastMessage | null;
}

export function Toast({ toast }: ToastProps) {
  if (!toast) return null;

  const style = (() => {
    switch (toast.tone) {
      case 'success':
        return { icon: CheckCircle2, border: 'border-[#86EFAC]/40', iconColor: 'text-[#86EFAC]' };
      case 'warning':
        return { icon: AlertTriangle, border: 'border-[#FDE68A]/45', iconColor: 'text-[#FDE68A]' };
      case 'error':
        return { icon: AlertCircle, border: 'border-[#FCA5A5]/45', iconColor: 'text-[#FCA5A5]' };
      default:
        return { icon: Info, border: 'border-[#A5B4FC]/35', iconColor: 'text-[#A5B4FC]' };
    }
  })();

  const Icon = style.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed left-1/2 bottom-8 z-50 flex items-center gap-2.5 bg-[#202943] border ${style.border} text-[#F8FAFC] text-[13px] font-medium rounded-full px-4 py-2.5 shadow-[0_16px_40px_rgba(0,0,0,0.5)] anim-toast-in max-w-[90vw]`}
    >
      <Icon className={`w-4 h-4 shrink-0 ${style.iconColor}`} />
      <span>{toast.text}</span>
    </div>
  );
}
