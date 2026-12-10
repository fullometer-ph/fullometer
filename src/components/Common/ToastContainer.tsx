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
      className="fixed top-16 sm:top-20 left-3 right-3 sm:left-auto sm:right-4 z-[60] flex flex-col gap-2 max-w-sm sm:w-full pointer-events-none"
    >
      {toasts.map((toast) => {
        const style =
          toast.variant === 'success'
            ? 'bg-[#0A5A70] text-white border-[#19D3A2]/50'
            : toast.variant === 'warning'
            ? 'bg-[#FEF7E6] text-[#92400E] border-[#FDE68A]'
            : toast.variant === 'error'
            ? 'bg-[#FDECEC] text-[#991B1B] border-[#FECACA]'
            : 'bg-white text-[#0B3C4C] border-[#E3EEF1]';

        const icon =
          toast.variant === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#19D3A2] shrink-0" aria-hidden="true" />
          ) : toast.variant === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-[#92400E] shrink-0" aria-hidden="true" />
          ) : toast.variant === 'error' ? (
            <XCircle className="w-4 h-4 text-[#E5533D] shrink-0" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 text-[#0A5A70] shrink-0" aria-hidden="true" />
          );

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto rounded-2xl border px-4 py-3 shadow-md flex items-center justify-between gap-2.5 text-[14px] font-medium ${style}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {icon}
              <div className="min-w-0">
                {toast.title && <p className="font-semibold text-[13px]">{toast.title}</p>}
                <p className="leading-snug">{toast.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
