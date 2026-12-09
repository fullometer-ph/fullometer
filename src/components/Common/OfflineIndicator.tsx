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
      const slow = eff === 'slow-2g' || eff === '2g' || (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.45);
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
      <div className="fixed bottom-20 sm:bottom-16 left-3 right-3 sm:left-auto sm:right-4 z-40 flex items-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg border border-emerald-400/40">
        <Wifi className="w-4 h-4 shrink-0" />
        <span>Back online · Synced with Batangas live transit feed</span>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        className="bg-amber-600 text-white px-3.5 py-2 text-xs font-bold flex items-center justify-center gap-2 border-b border-amber-700"
      >
        <WifiOff className="w-4 h-4 animate-pulse shrink-0" />
        <span>
          Offline Mode — Showing cached BW Line stops, transfer guide &amp; last known bay queues
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="bg-amber-50 text-amber-950 px-3.5 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 border-b border-amber-200"
    >
      <SignalLow className="w-4 h-4 text-amber-700 shrink-0" />
      <span>
        Slow mobile data ({effectiveTypeLabel || '2G'}) detected — Cached stop ETAs active while live updates load
      </span>
    </div>
  );
};
