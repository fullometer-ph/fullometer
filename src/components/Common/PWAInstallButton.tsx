import React, { useState, useEffect } from 'react';
import { Download, Share2, PlusSquare, Check } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu-item';
  onActionComplete?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onActionComplete,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    if ('serviceWorker' in navigator) {
      const baseUrl = import.meta.env.BASE_URL;
      const swPath =
        baseUrl === './' || baseUrl === '.'
          ? window.location.pathname.startsWith('/fullometer/')
            ? '/fullometer/sw.js'
            : '/sw.js'
          : `${baseUrl}sw.js`;
      navigator.serviceWorker.register(swPath).catch(() => {});
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
      onActionComplete?.();
    } else {
      setShowIOSModal(true);
    }
  };

  if (isInstalled) {
    if (variant === 'menu-item') {
      return (
        <div className="w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
          <Check className="w-4 h-4 shrink-0" />
          <span>FullOMeter App Installed</span>
        </div>
      );
    }
    return (
      <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-full border border-emerald-200 shrink-0">
        <Check className="w-3.5 h-3.5" /> Installed
      </span>
    );
  }

  return (
    <>
      {variant === 'menu-item' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          aria-label="Install FullOMeter PWA"
          className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-[var(--accent)] hover:opacity-95 text-white text-[14px] font-semibold transition cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Download className="w-4 h-4 shrink-0" />
            <span>Install FullOMeter app</span>
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleInstallClick}
          aria-label="Install FullOMeter PWA"
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="md:hidden">Install</span>
          <span className="hidden md:inline">Install app</span>
        </button>
      )}

      {/* Install Guide Bottom Sheet / Modal */}
      {showIOSModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs"
          onClick={() => setShowIOSModal(false)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-5 sm:p-6 shadow-2xl text-[var(--ink)] max-h-[90dvh] overflow-y-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden pb-3 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-[var(--line)]" />
            </div>

            <div className="flex items-center gap-3 mb-4">
              <img
                src="./logo.png"
                alt="FullOMeter"
                width={40}
                height={40}
                className="h-10 w-auto object-contain rounded-xl shrink-0"
              />
              <div>
                <h3 className="font-bold text-[16px] text-[var(--ink)]">
                  {isIOS ? 'Install on iPhone / iPad' : 'Install FullOMeter'}
                </h3>
                <p className="text-[13px] text-[var(--ink-muted)]">Add FullOMeter to your home screen</p>
              </div>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-[13px] bg-[var(--surface-subtle)] p-4 rounded-xl border border-[var(--line)]">
                <div className="flex items-start gap-3">
                  <div className="p-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
                    <Share2 className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--ink)]">1. Tap Share</p>
                    <p className="text-[var(--ink-muted)]">Tap the Share button in Safari bottom bar</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-1.5 rounded-lg bg-[var(--ok-bg)] text-[var(--ok)] shrink-0">
                    <PlusSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--ink)]">2. Add to Home Screen</p>
                    <p className="text-[var(--ink-muted)]">Scroll down and select &apos;Add to Home Screen&apos;</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-[13px] bg-[var(--surface-subtle)] p-4 rounded-xl border border-[var(--line)] text-[var(--ink-muted)] leading-relaxed">
                <p className="font-semibold text-[var(--ink)]">Browser install instructions:</p>
                <p>
                  Open your browser address bar menu (three dots or install icon) and select{' '}
                  <span className="font-bold text-[var(--ink)]">&quot;Install FullOMeter&quot;</span>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setShowIOSModal(false);
                onActionComplete?.();
              }}
              className="mt-5 w-full py-2.5 min-h-[44px] rounded-xl bg-[var(--accent)] text-white text-[14px] font-semibold transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
