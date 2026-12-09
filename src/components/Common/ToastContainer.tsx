import React from 'react';
import { useApp } from '../../context/AppContext';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed top-20 sm:top-20 left-3 right-3 sm:left-auto sm:right-4 z-[60] flex flex-col gap-2 max-w-sm sm:w-full pointer-events-none"
    >
      {toasts.map((toast) => {
        const style =
          toast.variant === 'success'
            ? 'bg-[#0A5A70] text-white border-[#19D3A2]/60'
            : toast.variant === 'warning'
            ? 'bg-amber-950 text-amber-50 border-amber-400/60'
            : toast.variant === 'error'
            ? 'bg-rose-950 text-rose-50 border-rose-400/60'
            : 'bg-slate-900 text-white border-cyan-500/40';

        const icon =
          toast.variant === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#19D3A2] shrink-0" />
          ) : toast.variant === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
          ) : toast.variant === 'error' ? (
            <XCircle className="w-4 h-4 text-rose-300 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-cyan-300 shrink-0" />
          );

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto rounded-2xl border px-3.5 py-2.5 shadow-xl backdrop-blur-md flex items-center justify-between gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-top-2 duration-200 ${style}`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {icon}
              <div className="min-w-0">
                {toast.title && <p className="font-extrabold text-[11px] opacity-90">{toast.title}</p>}
                <p className="leading-snug">{toast.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
