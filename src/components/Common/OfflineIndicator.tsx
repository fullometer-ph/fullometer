import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi, SignalLow } from 'lucide-react';

interface NetworkInfoLike {
  effectiveType?: string;
  downlink?: number;
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isWeakSignal, setIsWeakSignal] = useState(false);
  const [effectiveTypeLabel, setEffectiveTypeLabel] = useState<string>('');
  const [showRestored, setShowRestored] = useState(false);

  useEffect(() => {
    const evaluateConnection = () => {
      const conn = (navigator as unknown as { connection?: NetworkInfoLike }).connection;
      if (!conn) {
        setIsWeakSignal(false);
        return;
      }
      const eff = conn.effectiveType || '';
      const slow =
        eff === 'slow-2g' ||
        eff === '2g' ||
        (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.45);
      setIsWeakSignal(Boolean(slow));
      setEffectiveTypeLabel(eff.toUpperCase());
    };

    const handleOnline = () => {
      setIsOnline(true);
      evaluateConnection();
      setShowRestored(true);
      setTimeout(() => setShowRestored(false), 3200);
    };
    const handleOffline = () => setIsOnline(false);

    evaluateConnection();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const conn = (navigator as unknown as { connection?: NetworkInfoLike }).connection;
    conn?.addEventListener?.('change', evaluateConnection);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      conn?.removeEventListener?.('change', evaluateConnection);
    };
  }, []);

  if (isOnline && !isWeakSignal && !showRestored) return null;

  if (showRestored && isOnline && !isWeakSignal) {
    return (
      <div className="fixed bottom-20 lg:bottom-6 left-3 right-3 sm:left-auto sm:right-4 z-40 flex items-center gap-2 rounded-xl bg-[var(--ok-bg)] px-3.5 py-2.5 text-[14px] font-medium text-[var(--ok-text)] shadow-md border border-[var(--ok)]/30">
        <Wifi className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Back online · Synced with live rides</span>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        className="bg-[var(--warn-bg)] text-[var(--warn-text)] px-4 py-2 text-[14px] font-medium flex items-center justify-center gap-2 border-b border-[var(--warn)]/30"
      >
        <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Offline — showing saved corridor stops &amp; last known rides</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="bg-[var(--warn-bg)] text-[var(--warn-text)] px-4 py-2 text-[14px] font-medium flex items-center justify-center gap-2 border-b border-[var(--warn)]/30"
    >
      <SignalLow className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>
        Slow connection ({effectiveTypeLabel || '2G'}) — cached stops active while updates load
      </span>
    </div>
  );
};
